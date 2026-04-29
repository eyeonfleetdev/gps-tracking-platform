import dotenv from 'dotenv';
dotenv.config();

console.log("ENV TEST:", process.env.DB_USER);

import net from 'net';
import gt06Parser from './parser/gt06Parser.js';
import { saveDevice, saveLocation } from './services/locationService.js';

const PORT = process.env.PORT || 5023;

const server = net.createServer((socket) => {

	console.log('✅ Device connected:', socket.remoteAddress);

	socket.setKeepAlive(true);

	let buffer = Buffer.alloc(0);

	socket.on('data', async (data) => {

		console.log('📥 RAW DATA:', data.toString('hex')); // 🔥 IMPORTANT DEBUG

		buffer = Buffer.concat([buffer, data]);

		try {

			while (buffer.length >= 10) {

				const result = gt06Parser(buffer);

				if (!result || !result.packet) {
					console.log('⚠️ No valid packet parsed');
					break;
				}

				const { packet, consumed } = result;

				if (!consumed || consumed <= 0) {
					console.log('⚠️ Invalid consumed length');
					break;
				}

				buffer = buffer.slice(consumed);

				console.log('📦 Parsed Packet:', packet.type);

				switch (packet.type) {

					// ================= LOGIN =================
					case 'login':
						socket.imei = packet.imei;
						console.log('🔐 Login:', packet.imei);

						await saveDevice(packet.imei);
						console.log('✅ Device saved');

						socket.write(packet.response);
						break;

					// ================= LOCATION =================
					case 'location':

						console.log('📍 LOCATION PACKET RECEIVED');

						if (!socket.imei) {
							console.log('❌ IMEI missing, skipping location');
							break;
						}

						if (!packet.location) {
							console.log('❌ Location parsing failed');
							break;
						}

						console.log('📍 Parsed Location:', socket.imei, packet.location);

						await saveLocation(socket.imei, packet.location);

						console.log('✅ Location saved to DB');

						break;

					// ================= HEARTBEAT =================
					case 'heartbeat':
						console.log('💓 Heartbeat');

						socket.write(packet.response);
						break;

					default:
						console.log('⚠️ Unknown packet type');
				}
			}

		} catch (err) {
			console.error('❌ Parse Error:', err.message);
		}
	});

	socket.on('close', () => {
		console.log('❌ Device disconnected');
	});

	socket.on('error', (err) => {
		console.error('Socket error:', err.message);
	});
});

server.on('error', (err) => {
	console.error('Server error:', err.message);
});

server.listen(PORT, () => {
	console.log(`🚀 Server running on port ${PORT}`);
});