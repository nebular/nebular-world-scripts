/** @import * as NS from "@nebular-world/script" */
// @ts-check

const SUN = "light",
    LETTER = "burger-letter-0-0-0",
    DARKNESS = "darkness",
    COUNTER_LIGHT = "burger-counter-light",
    PICKUP_LIGHT = "burger-pickup-light",
    TAU = Math.PI * 2,
    ZENITH = "zenith",
    HORIZON = "horizon",
    NADIR = "nadir";

/** @typedef {{zenith: string, horizon: string, nadir: string}} SkyPalette */

/** @satisfies {NS.ScriptManifest} */
export const manifest = {
    api: 1,
    title: "Day / Night Cycle",
    description: "A four-minute sun and sky cycle with a dusk-to-dawn banner.",
    inputs: {
        daySeconds: {type: "number", label: "Full day (seconds)", default: 240, min: 1},
        startHour: {type: "number", label: "Starting hour (0\u201324)", default: 15.36, min: 0, max: 24},
        fogDensity: {type: "number", label: "Fog density", default: 0.00045, min: 0, step: 0.00005},
        sunPower: {type: "number", label: "Daylight intensity", default: 8, min: 0},
        nightFill: {type: "number", label: "Night fill intensity", default: 0.24, min: 0},
        counterPower: {type: "number", label: "Counter light intensity", default: 24, min: 0},
        pickupPower: {type: "number", label: "Pickup light intensity", default: 20, min: 0},
        bannerGlow: {type: "number", label: "Night banner glow", default: 1.4, min: 0},
        daySky: {type: "group", label: "Day sky", inputs: {
            zenith: {type: "color", label: "Overhead", default: "#327ec0", hex: true, noalpha: true},
            horizon: {type: "color", label: "Horizon", default: "#b9d7e5", hex: true, noalpha: true},
            nadir: {type: "color", label: "Below horizon", default: "#898578", hex: true, noalpha: true},
        }},
        duskSky: {type: "group", label: "Dusk and dawn sky", inputs: {
            zenith: {type: "color", label: "Overhead", default: "#334577", hex: true, noalpha: true},
            horizon: {type: "color", label: "Horizon", default: "#f39a62", hex: true, noalpha: true},
            nadir: {type: "color", label: "Below horizon", default: "#65504d", hex: true, noalpha: true},
        }},
        nightSky: {type: "group", label: "Night sky", inputs: {
            zenith: {type: "color", label: "Overhead", default: "#091329", hex: true, noalpha: true},
            horizon: {type: "color", label: "Horizon", default: "#273752", hex: true, noalpha: true},
            nadir: {type: "color", label: "Below horizon", default: "#121a2c", hex: true, noalpha: true},
        }},
    },
};

/**
 * Interpolate packed sRGB channels for the artist's sky palette.
 * @param {number|string} a Start packed color or hex string.
 * @param {number|string} b End packed color or hex string.
 * @param {number} t Blend fraction.
 * @returns {string} Six-digit hex color for exported material parameters.
 */
function colorBetween(a, b, t) {

    const
		from = typeof a === "string" ? Number.parseInt(a.slice(1), 16) : a,
        to = typeof b === "string" ? Number.parseInt(b.slice(1), 16) : b;

    let rgb = 0;

    for (let shift = 16; shift >= 0; shift -= 8) {
        const start = (from >> shift) & 255,
            end = (to >> shift) & 255;

        rgb |= Math.round(start + (end - start) * t) << shift;
    }

    return "#" + rgb.toString(16).padStart(6, "0");
}

/**
 * Smoothly map a sun elevation range to a normalized blend.
 * @param {number} a Low edge.
 * @param {number} b High edge.
 * @param {number} x Sun elevation factor.
 * @returns {number} Eased fraction from zero to one.
 */
function smooth(a, b, x) {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));

    return t * t * (3 - 2 * t);
}

export default class DayNight {
    #context;
    #inputs;
    #camera;
    #dome;
    #sky;
    #sun;
    #light;
    #banner;
    #counterLight;
    #pickupLight;
    #phase;
    #paletteTick = -1;
    #rotation = [0, -0.6, 0];

    /**
     * Cache the camera and dome facades for the render updates.
     * @param {NS.ScriptContext} context World script context.
     * @param {{daySeconds: number, startHour: number, fogDensity: number, sunPower: number, nightFill: number, counterPower: number, pickupPower: number, bannerGlow: number, daySky: SkyPalette, duskSky: SkyPalette, nightSky: SkyPalette}} inputs Inspector settings.
     */
    constructor(context, inputs) {
        this.#inputs = inputs;
        this.#phase = ((inputs.startHour + 18) % 24) / 24;
        this.#context = context;
        this.#camera = context.camera;
        this.#dome = context.self.transform;
    }

    /** Resolve the sky, sun and dedicated sign material and apply the starting palette. */
    Start() {
        const entities = this.#context.entities,
            sun = entities.require(SUN);

        this.#sky = this.#context.self.renderer?.material(0);
        this.#sun = sun.transform;
        this.#light = sun.light;
        this.#banner = entities.require(LETTER).renderer?.material(0);

        this.#counterLight = entities.require(COUNTER_LIGHT).light;
        this.#pickupLight = entities.require(PICKUP_LIGHT).light;

        this.Update(0);
    }

    /**
     * Center the dome on the active view and advance the world clock.
     * @param {number} dt Simulation seconds since the preceding update.
     */
    Update(dt) {
        this.#dome.position = this.#camera.position;
        this.#phase = (this.#phase + dt / Math.max(1, this.#inputs.daySeconds)) % 1;

        const angle = this.#phase * TAU,
            elevation = Math.sin(angle),
            daylight = smooth(-0.16, 0.32, elevation),
            tick = Math.floor(this.#phase * Math.max(1, this.#inputs.daySeconds) * 10);

        this.#rotation[0] = -Math.asin(Math.min(1, Math.max(0.07, elevation)));
        this.#rotation[1] = Math.cos(angle) * 0.9;
        this.#sun?.setRotation(this.#rotation);

        if (tick === this.#paletteTick) return;

        this.#paletteTick = tick;

        const above = elevation >= 0,
            dusk = this.#inputs.duskSky,
            palette = above ? this.#inputs.daySky : this.#inputs.nightSky,
            blend = above ? smooth(0, 0.58, elevation) : smooth(0, 0.32, -elevation),
            horizon = colorBetween(dusk.horizon, palette.horizon, blend),
            darkness = 1 - daylight;

        this.#sky?.setParameter(ZENITH, colorBetween(dusk.zenith, palette.zenith, blend));
        this.#sky?.setParameter(HORIZON, horizon);
        this.#sky?.setParameter(NADIR, colorBetween(dusk.nadir, palette.nadir, blend));
        this.#context.world.setEnvironment({fog: true, fogColor: horizon, fogDist: Math.max(0, this.#inputs.fogDensity)});
        this.#context.world.values.set(DARKNESS, darkness);
        if (this.#light) this.#light.color = colorBetween(0x97b5ff, 0xfff1d9, daylight);
        if (this.#light) this.#light.intensity = Math.max(0, this.#inputs.nightFill * (1 - daylight) + this.#inputs.sunPower * daylight);
        this.#banner?.set({emissiveIntensity: darkness * Math.max(0, this.#inputs.bannerGlow)});

        if (this.#counterLight) this.#counterLight.intensity = Math.max(0, this.#inputs.counterPower) * darkness;
        if (this.#pickupLight) this.#pickupLight.intensity = Math.max(0, this.#inputs.pickupPower) * darkness;
    }
}
