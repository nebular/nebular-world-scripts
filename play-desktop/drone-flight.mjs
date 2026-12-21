// @ts-check
/** @import * as NS from "@nebular-world/script" */
/** @typedef {{view: string, chaseCamera: string, cockpitCamera: string, topSpeed: number, thrust: string, brake: string, stick: string, yaw: string, reset: string}} FlightInputs */

const 
	REST = [0, 0, 0];

/** @satisfies {NS.ScriptManifest} */
export const manifest = {
	api: 1,
	title: "Drone Flight",
	description: "Gamepad flight with pitch, bank, yaw, and a dynamic collision body.",
	inputs: {
		chaseCamera: {type: "camera", label: "Chase Camera", size: 6},
		cockpitCamera: {type: "camera", label: "Cockpit Camera", size: 6},
		view: {type: "choice", label: "Preferred View", choose: ["Chase", "Cockpit"], default: "Chase", size: 12},
		topSpeed: {type: "number", label: "Top Speed (m/s)", min: 10, max: 250, default: 175},
		thrust: {type: "input", label: "Thrust", default: "drone-thrust"},
		brake: {type: "input", label: "Brake", default: "drone-brake"},
		stick: {type: "input", label: "Pitch and bank", default: "drone-flight-stick"},
		yaw: {type: "input", label: "Yaw", default: "drone-yaw"},
		reset: {type: "input", label: "Reset", default: "drone-reset"},
	},
};

export default class DroneFlight {
	#context;
	#inputs;
	#home;
	#homeRotation;
	#attitude;
	#desired;
	#error;
	#angles;
	#forward;
	#linear;
	#angular;
	#spin;
	#heading = 0;
	#cameraReady = false;
	/** @type {(() => void) | undefined} */
	#releaseControls;

	/** 
	 * @param {NS.ScriptContext} context Drone behavior context. 
	 * @param {FlightInputs} inputs Authored flight settings. 
	 */

	constructor(context, inputs) {

		const {Euler, Quaternion, Vector3} = context.three;

		this.#context = context;
		this.#inputs = inputs;
		this.#home = context.self.transform.position.slice();
		this.#homeRotation = context.self.transform.quaternion.slice();
		this.#attitude = new Quaternion();
		this.#desired = new Quaternion();
		this.#error = new Quaternion();
		this.#angles = new Euler(0, 0, 0, "YXZ");
		this.#forward = new Vector3();
		this.#linear = new Vector3();
		this.#angular = new Vector3();
		this.#spin = new Vector3();
	}

	/** 
	 * Return to the authored start and discard both linear and angular momentum. 
	 */
	#reset() {

		const {transform, rigidbody: body} = this.#context.self;
		if (!body) return;

		transform.position = this.#home;
		transform.quaternion = this.#homeRotation;

		body.velocity = REST;
		body.angularVelocity = REST;

		this.#angles.setFromQuaternion(this.#attitude.fromArray(this.#homeRotation));
		this.#heading = this.#angles.y;
	}

	/** 
	 * Steer the existing dynamic body without overriding the collision solver's position. 
	 * @param {number} dt Simulation seconds since the last update. 
	 */
	Update(dt) {

		const 
			{camera, input, self} = this.#context, 
			body = self.rigidbody;

		if (!body || dt <= 0) return;

		const 
			flightView = camera.id === this.#inputs.chaseCamera || camera.id === this.#inputs.cockpitCamera;

		if (!this.#cameraReady && camera.id) {
			this.#cameraReady = true;

			const preferred = this.#inputs.view === "Cockpit" 
				? this.#inputs.cockpitCamera 
				: this.#inputs.chaseCamera;

				if (flightView && camera.id !== preferred) camera.setActive(preferred);

		}

		const active = flightView && camera.targetId === self.id;

		if (active) {
			this.#releaseControls ??= input.exposeActions([
				{action: this.#inputs.stick, label: "Flight Stick"},
				{action: this.#inputs.thrust, label: "Thrust"},
			]);
		} else if (this.#releaseControls) this.OnDisable();

		if (!active && body.sleeping) return;
		if (active && input.pressed(this.#inputs.reset)) {
			this.#reset();
			return;
		}

		const
			step = Math.min(dt, 0.1),
			stick = active ? input.vector2(this.#inputs.stick) : null,
			bank = stick?.[0] ?? 0,
			pitch = stick?.[1] ?? 0,
			yaw = active ? input.axis(this.#inputs.yaw) : 0,
			throttle = active ? input.axis(this.#inputs.thrust) : 0,
			brake = active ? input.axis(this.#inputs.brake) : 1,
			speed = this.#linear.fromArray(body.velocity).length(),
			bankAuthority = Math.min(speed / 40, 1),
			targetSpeed = this.#inputs.topSpeed * throttle * (1 - brake);

		this.#headToward(bank, pitch, yaw, bankAuthority, step);
		this.#attitude.fromArray(self.transform.quaternion);
		this.#error.copy(this.#attitude).invert().premultiply(this.#desired);

		// Track the shortest rotation and keep angular response bounded after a collision.
		const direction = this.#error.w < 0 ? -1 : 1;
		this.#spin.set(this.#error.x, this.#error.y, this.#error.z).multiplyScalar(8 * direction).clampLength(0, 2.8);
		this.#angular.fromArray(body.angularVelocity).lerp(this.#spin, 1 - Math.exp(-8 * step));
		if (active || this.#angular.lengthSq() > 0.0001) body.angularVelocity = this.#angular.toArray();

		const response = brake > 0 ? 2.8 * brake : throttle > 0 ? 0.7 : 0.20;
		this.#forward.set(0, 0, -targetSpeed).applyQuaternion(this.#attitude);
		this.#linear.lerp(this.#forward, 1 - Math.exp(-response * step));
		if (active || this.#linear.lengthSq() > 0.0001) body.velocity = this.#linear.toArray();
	}

	/**
	 * Set a self-leveling attitude while mixing deliberate yaw with banked turns.
	 * @param {number} bank Stick input for roll. 
	 * @param {number} pitch Stick input for pitch.
	 * @param {number} yaw Rudder input. 
	 * @param {number} authority Turn strength at the current speed.
	 * @param {number} dt Simulation seconds.
	 */

	#headToward(bank, pitch, yaw, authority, dt) {
		this.#heading -= (yaw * 1.1 + bank * authority * 0.85) * dt;
		this.#angles.set(-pitch * 0.85, this.#heading, -bank * 0.95);
		this.#desired.setFromEuler(this.#angles);
	}
	/** Release the flight controls when this behavior stops accepting input. */
	OnDisable() {
		this.#releaseControls?.();
		this.#releaseControls = undefined;
	}

}
