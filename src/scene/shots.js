// Camera setups. The camera orbits `target` from azimuth `az` and elevation
// `el`, at whatever distance fits a subject of size [w, h] into the part of the
// screen the text isn't using. That keeps framing right at any window shape.
//
//   card   which side the text sits on, on wide screens
//   josh   where he is and what he's doing: yaw PI faces the desk
const DESK = { x: 0, z: 1.12, yaw: Math.PI, type: 1, wave: 0 };
const ASIDE = { x: -1.95, z: 2.05, yaw: Math.PI - 0.8, type: 0, wave: 0 };

export default {
  wide: { target: [-0.05, 1.55, 0.7], az: 0.68, el: 0.3, size: [7.3, 5.5], card: "left", josh: { x: 0.05, z: 1.4, yaw: 0.85, type: 0, wave: 1 } },
  shoulder: { target: [0.15, 1.62, -0.1], az: 0.5, el: 0.3, size: [2.5, 1.75], card: "right", josh: DESK },
  monitor: { target: [0, 1.77, -0.4], az: 0.0, el: 0.05, size: [1.86, 1.15], card: "left", josh: ASIDE },
  badges: { target: [1.78, 2.4, -0.85], az: 0.12, el: 0.0, size: [2.15, 1.4], card: "left", josh: ASIDE },
  laptop: { target: [-1.5, 1.03, 0.19], az: 0.12, el: 0.98, size: [1.16, 0.86], card: "right", josh: DESK },
  books: { target: [-1.6, 2.62, -0.8], az: 0.2, el: 0.05, size: [1.95, 1.5], card: "right", josh: DESK },
  rover: { target: [1.7, 1.22, -0.26], az: 0.5, el: 0.36, size: [1.15, 0.8], card: "left", josh: DESK },
  handheld: { target: [1.12, 1.17, 0.36], az: 0.12, el: 0.34, size: [0.82, 0.46], card: "left", josh: DESK },
  night: { target: [-0.05, 1.55, 0.7], az: 0.62, el: 0.26, size: [7.3, 5.4], card: "left", josh: { x: 0.05, z: 1.4, yaw: 0.8, type: 0, wave: 1 } },
};
