/** @import * as NS from "@nebular-world/script" */
// @ts-check

/** @typedef {{move: string, turn: string, jump: string, snapTurn: number, idle: string, walking: string, jumping: string, landing: string}} Inputs */

const HEAD_FORWARD = [0, 1];

/**
 * The manifest includes the script name and also the parameters
 * that are shown in the editor. Please check the documentation
 * about supported parameter types.
 * @satisfies {NS.ScriptManifest}
 */
export const manifest = {
	api: 1,
	title: "player-xr",
	inputs: {
		move: {type: "input", default: "move", icon: "gamepad"},
		turn: {type: "input", default: "look", icon: "gamepad"},
		jump: {type: "input", default: "jump", icon: "gamepad"},
		snapTurn: {type: "range", default: 30, min: 15, max: 90, step: 5, label: "Snap Turn"}
	},
};

export default class MyBehavior {
	/**
	 * @param {NS.ScriptContext} context
	 * @param {Inputs} inputs
	 */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
		/** @type {"grounded" | "airborne" | "landing"} */
		this.jumpPhase = "grounded";
		this.hasLeftGround = false;
		this.turnReady = true;
		/** @type {(() => void) | undefined} */
		this.removeAnimationListener = undefined;
	}

	// This is executed when the component is constructed
	Awake() {
		this.context.log.info("pibon movement awoke");
	}

	// This is executed after Awake, when the component has been created
	// and is placed into the scene
	Start() {
		this.context.log.info("pibon movement start");
		this.context.camera.setTarget(this.context.self.id);
		this.removeAnimationListener = this.context.events.on("animation.finished", (event) => {
			if (
				event.entity === this.context.self.id &&
				this.jumpPhase === "landing" &&
				event.state === this.inputs.landing
			) {
				this.jumpPhase = "grounded";
			}
		});
	}

	/**
	 * This is executed every frame
	 * @param {number} dt The current time in seconds
	 */
	Update(dt) {
		const
			character = this.context.self.character,
			move = this.context.input.vector2(this.inputs.move),
			turn = this.context.input.vector2(this.inputs.turn)[0],
			direction = this.context.camera.direction(move),
			headForward = this.context.camera.direction(HEAD_FORWARD),
			moving = Math.hypot(direction[0], direction[2]) > 0.0001;
		if (!character) return;

		character.moveBy(this.context.camera.consumeTracking());
		character.faceDirection(headForward);

		if (this.turnReady && Math.abs(turn) >= 0.7) {
			this.context.camera.turn(-Math.sign(turn) * this.inputs.snapTurn * Math.PI / 180);
			this.turnReady = false;
		} else if (!this.turnReady && Math.abs(turn) <= 0.3) {
			this.turnReady = true;
		}

		character.move(direction);
		if (
			this.jumpPhase === "grounded" &&
			this.context.input.pressed(this.inputs.jump) &&
			character.grounded
		) {
			character.jump();
			this.jumpPhase = "airborne";
			this.hasLeftGround = false;
		}

		if (this.jumpPhase === "airborne") {
			if (!character.grounded) {
				this.hasLeftGround = true;
			} else if (this.hasLeftGround) {
				this.jumpPhase = "landing";
				this.jumpPhase = "grounded";
			}
		}
	}

	// This is executed when the component is about to be destroyed
	OnDestroy() {
		this.removeAnimationListener?.();
	}
}
