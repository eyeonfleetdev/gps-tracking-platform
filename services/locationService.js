import { query } from '../config/db.js';

export async function saveDevice(imei) {
	await query(
		`INSERT INTO devices (imei)
		 VALUES ($1)
		 ON CONFLICT (imei) DO NOTHING`,
		[imei]
	);
}

export async function saveLocation(imei, location) {

	const result = await query(
		`SELECT id FROM devices WHERE imei = $1`,
		[imei]
	);

	if (result.rows.length === 0) return;

	const deviceId = result.rows[0].id;

	await query(
		`INSERT INTO locations (device_id, latitude, longitude, speed)
		 VALUES ($1, $2, $3, $4)`,
		[
			deviceId,
			location.latitude,
			location.longitude,
			location.speed || 0
		]
	);
}
