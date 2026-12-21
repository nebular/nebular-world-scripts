/** @import * as NS from "@nebular-world/script" */
// @ts-check


/**
 * The manifest includes the script name and also the parameters
 * that are shown in the editor. Please check the documentation
 * about supported parameter types.
 * @satisfies {NS.ScriptManifest}
 */
export const manifest = {
	api: 1,
	title: "light-flicker",
	inputs: {
		flicker:{type:"range", min:0.05, max:0.95, step:0.05, label:"Max Flicker Ratio"}
	}
};

export default class MyBehavior {

	#baseIntensity;
	#flicker;
	#time = Math.random() * 100;

	/**
	 * @param {NS.ScriptContext} context
	 * @param {NS.Inputs} inputs
	 */
	constructor(context, inputs) {
		this.context = context;
		this.#flicker = Number.isFinite(inputs.flicker) ? Math.min(Math.max(inputs.flicker, 0), 0.95) : 0.1;
	}

	// This is executed when the component is constructed
	Awake() {
		
	}

	// This is executed whenever the behavior and entity become enabled
	OnEnable() {
	}

	// This is executed after Awake, when the component has been created
	// and is placed into the scene
	Start() {
		this.#baseIntensity = this.context.self.light?.intensity ?? 0;
	}

	/**
	 * This is executed every frame
	 * @param {number} dt Elapsed time since the previous frame, in seconds
	 */
	Update(dt) {
		const light = this.context.self.light;

		if (!light) return;

		this.#time += dt;

		const variation = 0.5
			+ 0.3 * Math.sin(this.#time * 5.1)
			+ 0.15 * Math.sin(this.#time * 11.7)
			+ 0.05 * Math.sin(this.#time * 19.3);

		light.intensity = this.#baseIntensity * (1 - this.#flicker * variation);
	}

	// This is executed whenever an active behavior becomes disabled
	OnDisable() {
	}

	// This is executed when the component is about to be destroyed
	OnDestroy() {}
	}
