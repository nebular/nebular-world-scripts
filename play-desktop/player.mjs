/** @import * as NS from "@nebular-world/script" */
// @ts-check

/** @typedef {{move: string, jump: string, idle: string, walking: string, jumping: string, landing: string, carry_idle:string, carry_walking:string}} Inputs */

const
	FACING_DEAD_ZONE = 0.15,
	TURN_RATE = 3 * Math.PI,
	TAKEOFF_TIME = 100,
	JUMP_INTERVAL = 500,
	PHASE_GROUNDED = 0,
	PHASE_TAKEOFF = 1,
	PHASE_AIRBORNE = 2,
	PHASE_LANDING = 3;

/**
 * The manifest includes the script name and also the parameters
 * that are shown in the editor. Please check the documentation
 * about supported parameter types.
 * @satisfies {NS.ScriptManifest}
 */

export const manifest = {
	api: 1,
	title: "character-controller",
	inputs: {
		move: {type: "input", default: "move", icon:"gamepad"},
		jump: {type: "input", default: "jump", icon:"gamepad"},
		separator:{type:"separator", label:"Animations"},
		idle: {type: "animator-state", default: "idle", label: "Idle"},
		walking: {type: "animator-state", default: "walk", label: "Walking"},
		jumping: {type: "animator-state", default: "jump-up", label: "Jumping Up"},
		landing: {type: "animator-state", default: "jump-land", label: "Landing"},
		carry_idle: {type:"animator-state", label:"Carry - Idle"},
		carry_walking: {type:"animator-state", label:"Carry - Walking"},
	},
};

export default class CharacterController {

	/** @type {NS.Vec3} */
	#lerpDirection=[0,0,0];
	#mathUtils;
	#facing;
	#yaw = 0;
	#takeoffTime = 0;
	#landingTime = 0;
	#lastJump = 0;
	#jumpPhase = PHASE_GROUNDED;
	/** @type {(() => void) | undefined} */
	#releaseControls;


	/**
	 * @param {NS.ScriptContext} context
	 * @param {Inputs} inputs
	 */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
		/** @type {(() => void) | undefined} */
		this.removeAnimationListener = undefined;
		this.#mathUtils = context.three.MathUtils;
		this.#facing = new context.three.Vector3();
	}

	/**
	 *
	 * @param {[number, number, number]} source
	 * @param {readonly number[]} lerper
	 * @param {number} delta
	 */
	#lerpVec3(source, lerper, delta) {
		source[0]=this.#mathUtils.lerp(source[0], lerper[0], delta);
		source[1]=this.#mathUtils.lerp(source[1], lerper[1], delta);
		source[2]=this.#mathUtils.lerp(source[2], lerper[2], delta);
	}

	// This is executed when the component is constructed
	Awake() {}

	/** Offer this character's configured actions when a touch player follows it. */
	OnEnable() {
		if (!this.context.self.character) return;
		this.#releaseControls = this.context.input.exposeActions([
			{action: this.inputs.move, label: "Move"},
			{action: this.inputs.jump, label: "Jump"},
		]);
	}

	/** Release the controls when this behavior is suspended. */
	OnDisable() {
		this.#releaseControls?.();
		this.#releaseControls = undefined;
	}

	// This is executed after Awake, when the component has been created
	// and is placed into the scene
	Start() {
		this.removeAnimationListener = this.context.events.on("animation.finished", (event) => {
			if (
				event.entity === this.context.self.id &&
				this.jumpPhase === PHASE_LANDING &&
				event.state === this.inputs.landing
			) {
				this.jumpPhase = PHASE_GROUNDED;
			}
		});
	}

	/**
	 * This is executed every frame
	 * @param {Number} dt Elapsed seconds since the preceding update
	 */
	Update(dt) {

		const
			me = this.context.self,
			character = me.character;

		// script not attached to a character
		if (!character) return;

		// only move if current camera target is the player
		if (this.context.camera.targetId === me.id) {
			// chase mode conflicts with character movement
			this.context.camera.setChase(false);
		} else return;

		const
			animator = me.animator,
			move = this.context.input.vector2(this.inputs.move),
			direction = this.context.camera.direction(move),
			grabbing = me.desktopGrab?.holding;

		this.#lerpVec3(this.#lerpDirection, direction, 0.05);

		const moving = Math.hypot(this.#lerpDirection[0], this.#lerpDirection[2]) > FACING_DEAD_ZONE;

		if (Math.hypot(direction[0], direction[2]) > FACING_DEAD_ZONE) {

			if (this.#yaw === undefined) {
				me.visual.getWorldDirection(this.#facing);
				this.#yaw = Math.atan2(this.#facing.x, this.#facing.z);
			}

			const
				target = Math.atan2(direction[0], direction[2]),
				turn = this.#mathUtils.euclideanModulo(target - this.#yaw + Math.PI, 2 * Math.PI) - Math.PI,
				maxStep = TURN_RATE * dt;

			this.#yaw += this.#mathUtils.clamp(turn, -maxStep, maxStep);
			character.faceDirection(this.#facing.set(Math.sin(this.#yaw), 0, Math.cos(this.#yaw)));
		} else {
			this.#yaw = undefined;
		}

		const now = Date.now();

		switch (this.#jumpPhase) {
			case PHASE_GROUNDED:

				if (character.grounded) {
					if (this.context.input.pressed(this.inputs.jump) && !grabbing) {
						if (now - this.#lastJump < JUMP_INTERVAL) break;
						character.jump();
						this.#jumpPhase = PHASE_TAKEOFF;
						this.#takeoffTime = now;
						this.#lastJump = now;
					} else {
						character.move(this.#lerpDirection);
						if (animator) {
							const state = grabbing
								? moving ? this.inputs.carry_walking : this.inputs.carry_idle
								: moving ? this.inputs.walking : this.inputs.idle;
							if (animator.state !== state) animator.play(state);
						}
					}
				}
				break;

			case PHASE_TAKEOFF:
				if (!character.grounded) {
					this.#jumpPhase = PHASE_AIRBORNE;
					animator?.playOnce(this.inputs.jumping);
				} else {
					if (now - this.#takeoffTime > TAKEOFF_TIME) this.#jumpPhase = PHASE_GROUNDED;
				}
				break;
			case PHASE_LANDING:

				if (now - this.#landingTime > 500) {
					this.#jumpPhase = PHASE_GROUNDED;
				}
				break;

			case PHASE_AIRBORNE:
				if (character.grounded) {
					if (animator) {
						this.#jumpPhase = PHASE_LANDING;
						const state = moving ? this.inputs.walking : this.inputs.idle;
						animator.playOnce(this.inputs.landing, {return: state});
						this.#landingTime = now;
					} else {
						this.#jumpPhase = PHASE_GROUNDED;
					}
				}
				break;
		}
	}

	// This is executed when the component is about to be destroyed
	OnDestroy() {
		this.removeAnimationListener?.();
	}
}
