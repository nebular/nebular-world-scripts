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
	title: "torch",
	inputs: {
		distance:{
			type:"number"
		},
		player:{
			type:"entity"
		}
	}
};

const UPDATE_RATE = 15;

export default class MyBehavior {

	updateRate = 0;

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
		this.target = this.context.entities.get(this.inputs.player);
		this.particle = this.context.self.particles;
	}

	// This is executed whenever the behavior and entity become enabled
	OnEnable() {
	}

	// This is executed after Awake, when the component has been created
	// and is placed into the scene
	Start() {
	}

	/**
	 * This is executed every frame
	 * @param {number} dt The current time in seconds
	 */
	Update(dt) {

		this.updateRate++;
		if (this.updateRate % UPDATE_RATE) return;

		if (this.particle && this.target && this.inputs.distance > 0) {

			const playerDistance = new this.context.math.Vector3().fromArray(this.target.transform.position)
				.distanceToSquared(new this.context.math.Vector3().fromArray(this.context.self.transform.worldPosition));
			
			if (playerDistance < this.inputs.distance * this.inputs.distance) {
				if (!this.particle.enabled) this.particle.start();
			} else {
				if (this.particle.enabled) this.particle.stop();
			}	
		}
	
	}

	// This is executed whenever an active behavior becomes disabled
	OnDisable() {
	}

	// This is executed when the component is about to be destroyed
	OnDestroy() {}
	}
