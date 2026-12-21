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
	title: "wall-brick",
	inputs: {}
};

export default class MyBehavior {
	/**
	 * @param {NS.ScriptContext} context
	 * @param {NS.Inputs} inputs
	 */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
	}

	// This is executed when the component is constructed
	Awake() {

	}

	// This is executed whenever the behavior and entity become enabled
	OnEnable() {
	}

	/**
	 *
	 * @param {number} x
	 * @param {number} y
	 * @param {number} w
	 * @param {number} h
	 */
	hazCubos(x, y, w, h) {
		/** @type {NS.InstanceDefinition[]} */
		const cubos=[];
		this.context.log.info("Creating "+x+"x"+y+" instances");
		for (let i=0;i<x; i++) {
			for (let j=0;j<y; j++) {
				cubos.push({
					position:[i*w, j*h, 0],
					uv:[i/x, j/y, 1/x, 1/y]
				})
			}
		}
		if (this.context.self.instances?.count??0 > 0) {
			this.context.self.instances?.deleteAll();
		}
		this.context.self.instances?.create(cubos);

	}

	// This is executed after Awake, when the component has been created
	// and is placed into the scene
	Start() {
		this.hazCubos(10,10,1,1);
	}

	/**
	 * This is executed every frame
	 * @param {number} dt The current time in seconds
	 */
	Update(dt) {
	}

	// This is executed whenever an active behavior becomes disabled
	OnDisable() {
	}

	// This is executed when the component is about to be destroyed
	OnDestroy() {}
}
