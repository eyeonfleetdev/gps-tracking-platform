import crc from 'crc';

// ================= IMEI =================
function parseIMEI(data) {
	if (data.length < 8) return null;

	let imei = '';
	for (let i = 0; i < 8; i++) {
		const byte = data[i];
		imei += ((byte >> 4) & 0x0f).toString();
		imei += (byte & 0x0f).toString();
	}
	return imei.replace(/^0+/, '');
}

// ================= LOCATION =================
function parseLocation(data) {

	if (!data || data.length < 18) {
		return null;
	}

	try {
		const latRaw = data.readUInt32BE(7);
		const lngRaw = data.readUInt32BE(11);

		let lat = latRaw / 1800000;
		let lng = lngRaw / 1800000;

		const speed = data[15];

		const courseStatus = data.readUInt16BE(16);

		const isWest = (courseStatus & 0x0800) !== 0;

// GT06 usually sends North by default, South bit unreliable in 0x22
if (isWest) lng = -lng;

// Force latitude positive for India region (temporary safe fix)
lat = Math.abs(lat);

		return { lat, lng, speed };

	} catch (err) {
		console.log("❌ Location parse error:", err.message);
		return null;
	}
}

// ================= RESPONSE =================
function buildResponse(protocol, serial) {
	const buffer = Buffer.alloc(10);

	buffer.writeUInt16BE(0x7878, 0);
	buffer.writeUInt8(0x05, 2);
	buffer.writeUInt8(protocol, 3);
	buffer.writeUInt8(0x01, 4);

	buffer.writeUInt16BE(serial || 0x0001, 5);

	const crcVal = crc.crc16xmodem(buffer.slice(2, 7));
	buffer.writeUInt16BE(crcVal, 7);

	buffer.writeUInt8(0x0d, 8);
	buffer.writeUInt8(0x0a, 9);

	return buffer;
}

// ================= MAIN PARSER =================
export default function gt06Parser(buffer) {

	if (buffer.length < 10) return { packet: null, consumed: 0 };

	const start = buffer.indexOf(0x78);

	if (start === -1 || buffer[start + 1] !== 0x78)
		return { packet: null, consumed: 0 };

	const len = buffer[start + 2];
	const totalLength = len + 5;

	if (buffer.length < start + totalLength)
		return { packet: null, consumed: 0 };

	const protocol = buffer[start + 3];

	const dataStart = start + 4;
	const dataEnd = start + 2 + len;
	const data = buffer.slice(dataStart, dataEnd);

	let serial = 0x0001;

	try {
		if (buffer.length >= start + 2 + len + 2) {
			serial = buffer.readUInt16BE(start + 2 + len);
		}
	} catch (e) {}

	// ================= SWITCH =================
	switch (protocol) {

		// 🔐 LOGIN
		case 0x01: {
			const imei = parseIMEI(data);

			if (!imei) {
				return { packet: null, consumed: start + totalLength };
			}

			return {
				packet: {
					type: 'login',
					imei,
					response: buildResponse(0x01, serial)
				},
				consumed: start + totalLength
			};
		}

		// 📍 LOCATION (OLD + NEW)
		case 0x12:
		case 0x22: {

			console.log('📦 LOCATION PACKET RECEIVED');
			console.log('📡 RAW DATA:', data.toString('hex'));

			const location = parseLocation(data);

			if (!location) {
				console.log('❌ Location parsing failed');
				return {
					packet: null,
					consumed: start + totalLength
				};
			}

			console.log('📍 Parsed Location:', location);

			return {
				packet: {
					type: 'location',
					location: {
						latitude: location.lat,
						longitude: location.lng,
						speed: location.speed
					}
				},
				consumed: start + totalLength
			};
		}

		// 💓 HEARTBEAT
		case 0x13:
			return {
				packet: {
					type: 'heartbeat',
					response: buildResponse(0x13, serial)
				},
				consumed: start + totalLength
			};

		// ❓ UNKNOWN
		default:
			return {
				packet: { type: 'unknown' },
				consumed: start + totalLength
			};
	}
}
