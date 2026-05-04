import dotenv from 'dotenv';
dotenv.config();

console.log("🌱 ENV TEST:", process.env.DB_USER);

import net from 'net';
import gt06Parser from './parser/gt06Parser.js';
import { saveDevice, saveLocation } from './services/locationService.js';

const PORT = process.env.PORT || 5023;

const server = net.createServer((socket) => {

	console.log('==============================');
	console.log('✅ Device connected');
	console.log('IP:', socket.remoteAddress);
	console.log('PORT:', socket.remotePort);
	console.log('==============================');

	socket.setKeepAlive(true);

	let buffer = Buffer.alloc(0);

	socket.on('data', async (data) => {

		console.log('--------------------------------');
		console.log('📥 RAW DATA LENGTH:', data.length);
		console.log('📥 RAW DATA HEX   :', data.toString('hex'));
		console.log('--------------------------------');

		buffer = Buffer.concat([buffer, data]);

		try {

			while (buffer.length >= 10) {

				const result = gt06Parser(buffer);

				if (!result || !result.packet) {
					console.log('⚠️ No valid packet parsed, waiting for more data...');
					break;
				}

				const { packet, consumed } = result;

				if (!consumed || consumed <= 0) {
					console.log('⚠️ Invalid consumed length, breaking loop');
					break;
				}

				console.log('📦 Consumed bytes:', consumed);

				buffer = buffer.slice(consumed);

				console.log('📦 Packet Type:', packet.type);

				switch (packet.type) {

					// ================= LOGIN =================
					case 'login':

						socket.imei = packet.imei;

						console.log('🔐 LOGIN PACKET');
						console.log('IMEI:', packet.imei);

						await saveDevice(packet.imei);
						console.log('✅ Device saved to DB');

						if (packet.response) {
							socket.write(packet.response);
							console.log('📤 Sent LOGIN ACK');
						}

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

						console.log('📍 Parsed Location:', {
							imei: socket.imei,
							...packet.location
						});

						await saveLocation(socket.imei, packet.location);

						console.log('✅ Location saved to DB');

						break;

					// ================= HEARTBEAT =================
					case 'heartbeat':

						console.log('💓 HEARTBEAT RECEIVED');

						if (packet.response) {
							socket.write(packet.response);
							console.log('📤 Sent HEARTBEAT ACK');
						}

						break;

					// ================= UNKNOWN =================
					default:
						console.log('⚠️ Unknown packet type:', packet.type);
				}
			}

		} catch (err) {
			console.error('❌ Parse Error:', err);
		}
	});

	socket.on('close', () => {
		console.log('❌ Device disconnected:', socket.remoteAddress);
	});

	socket.on('error', (err) => {
		console.error('❌ Socket error:', err.message);
	});
});

// Server level errors
server.on('error', (err) => {
	console.error('❌ Server error:', err.message);
});

// Start server
server.listen(PORT, '0.0.0.0', () => {
	console.log('===================================');
	console.log(`🚀 Server running on port ${PORT}`);
	console.log('Listening on 0.0.0.0 (all interfaces)');
	console.log('===================================');
});
