/** @import * as NS from "@nebular-world/script" */
// @ts-check

/** @typedef {{throttle: string, steer: string, brake: string, use: string, switchView: string, camera: string, alternateCamera?: string, driver?: string, exitMarker: string, engineForce: number, brakeForce: number, parkingBrake: number, steeringDegrees: number, steeringReduction: number}} Inputs */

const
	INTERACTION_EVENT = "interaction",
	RELEASED = "released",
	RADIANS_PER_DEGREE = Math.PI / 180,
	REAR_STEERING_FADE_START = 10 / 3.6,
	REAR_STEERING_FADE_END = 40 / 3.6;

/** @satisfies {NS.ScriptManifest} */
const manifest = {
	api: 1,
	title: "Cybertruck",
	inputs: {
		throttle: {type: "input", default: "vehicle-throttle", icon: "gamepad", label: "Throttle / reverse"},
		steer: {type: "input", default: "vehicle-steer", icon: "gamepad", label: "Steering"},
		brake: {type: "input", default: "jump", icon: "gamepad"},
		use: {type: "input", default: "use", icon: "gamepad"},
		switchView: {type: "input", default: "vehicle-view", icon: "gamepad", label: "Switch vehicle view"},
		sepcams: {type: "separator", label: "Cameras and marker", size: 12},
		camera: {type: "camera", default: "truck-cockpit", label: "Driving camera", size: 12},
		alternateCamera: {type: "camera", optional: true, label: "Alternate driving camera", size: 12},
		exitMarker: {type: "entity", default: "truck-exit", label: "Vehicle exit marker", size: 12},
		sepfeats: {type: "separator", label: "Vehicle Performance", size: 12},
		engineForce: {type: "number", default: 1800, min: 0, step: 100, label: "Engine force", size: 4},
		brakeForce: {type: "number", default: 80, min: 0, step: 5, label: "Brake force", size: 4},
		parkingBrake: {type: "number", default: 20, min: 0, step: 5, label: "Parking brake", size: 4},
		steeringDegrees: {type: "range", size: 6, default: 30, min: 5, max: 60, step: 1, label: "Max steering (°)"},
		steeringReduction: {type: "range", size: 6, default: 0.22, min: 0, max: 1, step: 0.01, label: "Steering Reduction"},
	},
};

class Cybertruck {
	#driving = false;
	/** @type {(() => void) | undefined} */
	#releaseControls;
	/** @type {(() => void) | undefined} */
	#unsubscribe;
	/** @type {string | undefined} */
	#driver;
	/** @type {NS.Entity | undefined} */
	#character;

	/**
	 * @param {NS.ScriptContext} context APIs owned by this world and vehicle.
	 * @param {Inputs} inputs Authored vehicle configuration.
	 */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
	}

	/** Start listening for entry after the interaction button is released. */
	Start() {
		this.#unsubscribe = this.context.events.on(INTERACTION_EVENT, this.#onInteraction);
	}

	/**
	 * Start driving on the completed door interaction.
	 * @param {string | undefined} driver
	 */
	#drive(driver) {

		if (this.#driving) return;

		const
			{camera, entities, input, self} = this.context;

		if (!self.raycastVehicle?.wheelCount) return;

		this.#driver = driver;

		if (driver) {
			const character = entities.get(driver);
			character?.setEnabled(false);
			this.#character = character;
		}

		camera.setActive(this.inputs.camera);
		if (self.interactions) self.interactions.enabled = false;
		this.#driving = true;

		const {steer, throttle, brake, use, switchView, alternateCamera} = this.inputs;
		this.#releaseControls = input.exposeActions([
			{action: steer, stick: true},
			{action: throttle, label: "Throttle"},
			{action: throttle, label: "Reverse", direction: -1},
			{action: brake, label: "Brake"},
			...(alternateCamera ? [{action: switchView, label: "View"}] : []),
			{action: use, label: "Exit"},
		]);
	}

	/**
	 * Start driving on the completed door interaction.
	 * @param {NS.ScriptEngineEvents["interaction"]} event Door interaction.
	 */
	#onInteraction = event => {

		if (this.#driving || event.entity !== this.context.self.id ||
			event.action !== this.inputs.use || event.phase !== RELEASED) return;

		this.#drive(event.interactor);

	};

	/** Apply the driver's commands and switch between the authored driving views. */
	Update() {
		if (!this.#driving) return;

		const
			{input, camera, self} = this.context,
			{throttle, steer, brake, use, switchView, alternateCamera, engineForce, steeringDegrees, steeringReduction, brakeForce} = this.inputs;

		if (input.pressed(use)) {
			this.#exit();
			return;
		}

		if (alternateCamera && input.pressed(switchView)) {
			camera.setActive(camera.id === alternateCamera ? this.inputs.camera : alternateCamera);
		}

		const vehicle = self.raycastVehicle;

		if (!vehicle) return;

		const
			speed = Math.abs(vehicle.speed),
			steeringLimit = steeringDegrees / (1 + steeringReduction * speed),
			counterSteeringScale = Math.max(0, Math.min(1,
				(REAR_STEERING_FADE_END - speed) / (REAR_STEERING_FADE_END - REAR_STEERING_FADE_START)));

		vehicle.set({
			engineForce: -input.axis(throttle) * engineForce,
			steering: -input.axis(steer) * steeringLimit * RADIANS_PER_DEGREE,
			counterSteeringScale,
			brake: input.button(brake) ? brakeForce : 0,
		});
	}

	/** Park the vehicle, place the driver at the door, and restore the startup camera. */
	#exit() {
		const
			{entities, self, camera} = this.context,
			{exitMarker, parkingBrake} = this.inputs;

		this.#driving = false;
		this.#releaseControls?.();
		this.#releaseControls = undefined;
		self.raycastVehicle?.set({engineForce: 0, steering: 0, brake: parkingBrake});

		if (this.#character) {

			const
				marker = entities.get(exitMarker);

			if (marker) this.#character.transform.position = marker.transform.worldPosition;
			this.#character.setEnabled(true);
		}

		if (self.interactions) self.interactions.enabled = true;
		camera.setActive();
	}

	/** Release gameplay control when the behavior is disabled. */
	OnDisable() {
		if (this.#driving) this.#exit();
	}

	/** Release the door event subscription. */
	OnDestroy() {
		this.#unsubscribe?.();
	}
}

export {manifest, Cybertruck as default};
