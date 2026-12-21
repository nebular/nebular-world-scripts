/** @import * as NS from "@nebular-world/script" */
// @ts-check

/** @typedef {{camera: string}} Inputs */

/**
 * The manifest includes the script name and also the parameters
 * that are shown in the editor. Please check the documentation
 * about supported parameter types.
 * @satisfies {NS.ScriptManifest}
 */
export const manifest = {
	api: 1,
	title: "train-ride",
	inputs: {
		camera: {type: "string", label: "Camera Inside"},
	},
};

const TAG = "TRAIN SCRIPT";

export default class MyBehavior {
	/**
	 * @param {NS.ScriptContext} context
	 * @param {Inputs} inputs
	 */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
	}

	/** This is executed when the component is constructed. */
	Awake() {}

	/** This is executed whenever the behavior and entity become enabled. */
	OnEnable() {}

	/** Bind train boarding to the authored interaction action. */
	Start() {
		this.context.events.on("interaction", (event) => {

			if (event.entity !== this.context.self.id || event.phase !== "released" || !event.interactor) return;

			this.context.log.info(TAG, "interaction", event);

			const
				{camera} = this.inputs,
				interactor = this.context.entities.require(event.interactor),
				character = interactor.character;

			if (camera && character) {
				if (character.carrier === this.context.self.id) {
					character.detach();
					this.context.camera.setActive();
				} else {
					this.context.camera.setActive(camera);
					character.attach(this.context.self.id);
				}
			}

		});
	}

	/**
	 * This is executed every frame.
	 * @param {number} _dt The current time in seconds.
	 */
	Update(_dt) {}

	/** This is executed whenever an active behavior becomes disabled. */
	OnDisable() {}

	/** This is executed when the component is about to be destroyed. */
	OnDestroy() {}
}
