import net from 'net';

const HOST = '127.0.0.1';
const PORT = 5023;

// Your device IMEI (must match parser expectation)
const IMEI = '359339075060032';

const client = new net.Socket();

client.connect(PORT, HOST, () => {
	console.log('✅ Connected to server');

	sendLogin();

	// send location every 5 seconds
	setInterval(() => {
		sendLocation();
	}, 5000);

	// send heartbeat every 10 seconds
	setInterval(() => {
		sendHeartbeat();
	}, 10000);
});

// ================= LOGIN =================
function sendLogin() {
	const loginPacket = Buffer.from(
		'78780d01035933907506003200018cdd0d0a',
		'hex'
	);

	console.log('📤 Sending LOGIN');
	client.write(loginPacket);
}

// ================= LOCATION =================
function sendLocation() {

	// CLEAN & COMPATIBLE LOCATION PACKET
	const locationPacket = Buffer.from(
		'78781f12160c1a0b2d1e0102030405060708090a0b0c0d000100010d0a',
		'hex'
	);

	console.log('📤 Sending LOCATION');
	client.write(locationPacket);
}
// ================= HEARTBEAT =================
function sendHeartbeat() {
	const heartbeatPacket = Buffer.from(
		'78780a130000000000000001d9dc0d0a',
		'hex'
	);

	console.log('📤 Sending HEARTBEAT');
	client.write(heartbeatPacket);
}

// ================= RECEIVE =================
client.on('data', (data) => {
	console.log('📥 Server Response:', data.toString('hex'));
});

// ================= ERROR =================
client.on('error', (err) => {
	console.error('❌ Client error:', err.message);
});

// ================= CLOSE =================
client.on('close', () => {
	console.log('❌ Connection closed');
});