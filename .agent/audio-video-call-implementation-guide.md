# Audio & Video Call Implementation Guide for SINWTF Backend

## 📋 Current System Analysis

### What You Currently Have:
1. **WebSocket Server** (using `ws` library)
   - Located in: `src/helpars/Socket/socketHandler.ts`
   - Running on the same HTTP server as your Express app
   - Currently handles: Chat messaging, user presence, online/offline status
   - Authentication: Token-based via `socketAuth`

2. **Database Schema** (Prisma)
   - User model with online status tracking (`isOnline`, `lastSeen`)
   - Chat model for text messaging
   - User roles: ADMIN, CLENER, OWNER

3. **Tech Stack**:
   - Backend: Node.js + Express + TypeScript
   - WebSocket: `ws` library (NOT Socket.IO, though it's in package.json)
   - Database: PostgreSQL with Prisma ORM
   - Authentication: JWT tokens

---

## 🎯 How to Implement Audio/Video Calling

### Option 1: WebRTC with Your Current WebSocket (Recommended)

**Why this approach?**
- You already have WebSocket infrastructure
- WebRTC is the industry standard for real-time audio/video
- Works peer-to-peer (P2P) for better performance
- Free and open-source

#### Architecture Overview:
```
[User A Browser] ←→ [WebRTC] ←→ [User B Browser]
        ↓                              ↓
    [WebSocket Signaling Server (Your Backend)]
```

#### How It Works:
1. **Signaling Phase** (via your WebSocket):
   - User A initiates call → sends "offer" to server
   - Server forwards offer to User B
   - User B accepts → sends "answer" back
   - Both exchange ICE candidates (network info)

2. **Connection Phase** (WebRTC):
   - Direct peer-to-peer connection established
   - Audio/video streams flow directly between users
   - Your server only handles signaling, not media

---

### Implementation Steps:

#### Step 1: Update Database Schema

Add call tracking to your Prisma schema:

```prisma
enum CallType {
  AUDIO
  VIDEO
}

enum CallStatus {
  INITIATED
  RINGING
  ACCEPTED
  REJECTED
  ENDED
  MISSED
  BUSY
}

model Call {
  id          String      @id @default(cuid())
  callerId    String
  receiverId  String
  callType    CallType
  status      CallStatus  @default(INITIATED)
  startedAt   DateTime?
  endedAt     DateTime?
  duration    Int?        // in seconds
  
  caller      User        @relation("CallerCalls", fields: [callerId], references: [id], onDelete: Cascade)
  receiver    User        @relation("ReceiverCalls", fields: [receiverId], references: [id], onDelete: Cascade)
  
  createdAt   DateTime    @default(now())
  updatedAt   DateTime    @updatedAt
  
  @@map("calls")
}

// Add to User model:
model User {
  // ... existing fields ...
  callerCalls     Call[]  @relation("CallerCalls")
  receiverCalls   Call[]  @relation("ReceiverCalls")
}
```

#### Step 2: Install Required Packages

```bash
npm install simple-peer wrtc
npm install --save-dev @types/simple-peer
```

**Note**: 
- `simple-peer`: Simplifies WebRTC implementation
- `wrtc`: WebRTC implementation for Node.js (optional, for server-side testing)

#### Step 3: Extend WebSocket Handler

Add these new message types to `socketHandler.ts`:

```typescript
// New message types to handle:
// 1. call:initiate - Start a call
// 2. call:offer - WebRTC offer
// 3. call:answer - WebRTC answer
// 4. call:ice-candidate - ICE candidate exchange
// 5. call:accept - Receiver accepts call
// 6. call:reject - Receiver rejects call
// 7. call:end - End the call
// 8. call:busy - User is busy
```

**Example implementation structure**:

```typescript
ws.on("message", async (msg) => {
  const data = JSON.parse(msg.toString());

  // ===== INITIATE CALL =====
  if (data.type === "call:initiate") {
    const { receiverId, callType } = data; // callType: "AUDIO" or "VIDEO"
    
    // 1. Check if receiver is online
    const receiverPresence = connectedUsers.get(receiverId);
    if (!receiverPresence) {
      ws.send(JSON.stringify({ 
        type: "call:error", 
        message: "User is offline" 
      }));
      return;
    }
    
    // 2. Create call record in database
    const call = await prisma.call.create({
      data: {
        callerId: senderId,
        receiverId,
        callType,
        status: "INITIATED"
      }
    });
    
    // 3. Notify receiver about incoming call
    receiverPresence.ws.send(JSON.stringify({
      type: "call:incoming",
      callId: call.id,
      callerId: senderId,
      callType,
      callerInfo: { /* user details */ }
    }));
    
    // 4. Confirm to caller
    ws.send(JSON.stringify({
      type: "call:initiated",
      callId: call.id,
      status: "ringing"
    }));
  }

  // ===== ACCEPT CALL =====
  if (data.type === "call:accept") {
    const { callId } = data;
    
    // Update call status
    await prisma.call.update({
      where: { id: callId },
      data: { 
        status: "ACCEPTED",
        startedAt: new Date()
      }
    });
    
    // Notify caller that call was accepted
    const call = await prisma.call.findUnique({ where: { id: callId } });
    const callerPresence = connectedUsers.get(call.callerId);
    
    if (callerPresence) {
      callerPresence.ws.send(JSON.stringify({
        type: "call:accepted",
        callId
      }));
    }
  }

  // ===== WEBRTC SIGNALING =====
  if (data.type === "call:offer") {
    const { receiverId, offer, callId } = data;
    const receiverPresence = connectedUsers.get(receiverId);
    
    if (receiverPresence) {
      receiverPresence.ws.send(JSON.stringify({
        type: "call:offer",
        callId,
        offer,
        callerId: senderId
      }));
    }
  }

  if (data.type === "call:answer") {
    const { callerId, answer, callId } = data;
    const callerPresence = connectedUsers.get(callerId);
    
    if (callerPresence) {
      callerPresence.ws.send(JSON.stringify({
        type: "call:answer",
        callId,
        answer
      }));
    }
  }

  if (data.type === "call:ice-candidate") {
    const { targetUserId, candidate, callId } = data;
    const targetPresence = connectedUsers.get(targetUserId);
    
    if (targetPresence) {
      targetPresence.ws.send(JSON.stringify({
        type: "call:ice-candidate",
        callId,
        candidate,
        fromUserId: senderId
      }));
    }
  }

  // ===== END CALL =====
  if (data.type === "call:end") {
    const { callId, targetUserId } = data;
    
    // Update call record
    const call = await prisma.call.findUnique({ where: { id: callId } });
    if (call && call.startedAt) {
      const duration = Math.floor((Date.now() - call.startedAt.getTime()) / 1000);
      
      await prisma.call.update({
        where: { id: callId },
        data: {
          status: "ENDED",
          endedAt: new Date(),
          duration
        }
      });
    }
    
    // Notify other user
    const targetPresence = connectedUsers.get(targetUserId);
    if (targetPresence) {
      targetPresence.ws.send(JSON.stringify({
        type: "call:ended",
        callId
      }));
    }
  }

  // ===== REJECT CALL =====
  if (data.type === "call:reject") {
    const { callId } = data;
    
    await prisma.call.update({
      where: { id: callId },
      data: { status: "REJECTED" }
    });
    
    const call = await prisma.call.findUnique({ where: { id: callId } });
    const callerPresence = connectedUsers.get(call.callerId);
    
    if (callerPresence) {
      callerPresence.ws.send(JSON.stringify({
        type: "call:rejected",
        callId
      }));
    }
  }
});
```

#### Step 4: Frontend Implementation (Client Side)

**HTML Structure**:
```html
<div id="call-container">
  <video id="localVideo" autoplay muted></video>
  <video id="remoteVideo" autoplay></video>
  <audio id="remoteAudio" autoplay></audio>
  
  <button id="startVideoCall">Start Video Call</button>
  <button id="startAudioCall">Start Audio Call</button>
  <button id="endCall">End Call</button>
</div>
```

**JavaScript (Client)**:
```javascript
let localStream = null;
let peerConnection = null;
let currentCallId = null;

const configuration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

// Initialize WebSocket connection
const ws = new WebSocket('ws://your-server.com', {
  headers: { authorization: 'Bearer YOUR_TOKEN' }
});

// Start a call
async function startCall(receiverId, callType) {
  try {
    // 1. Get user media (camera/microphone)
    const constraints = {
      audio: true,
      video: callType === 'VIDEO' ? true : false
    };
    
    localStream = await navigator.mediaDevices.getUserMedia(constraints);
    document.getElementById('localVideo').srcObject = localStream;
    
    // 2. Initiate call via WebSocket
    ws.send(JSON.stringify({
      type: 'call:initiate',
      receiverId,
      callType
    }));
    
  } catch (error) {
    console.error('Error starting call:', error);
  }
}

// Handle incoming call
ws.onmessage = async (event) => {
  const data = JSON.parse(event.data);
  
  if (data.type === 'call:incoming') {
    // Show incoming call UI
    const accept = confirm(`Incoming ${data.callType} call from ${data.callerInfo.name}`);
    
    if (accept) {
      currentCallId = data.callId;
      
      // Get user media
      const constraints = {
        audio: true,
        video: data.callType === 'VIDEO'
      };
      localStream = await navigator.mediaDevices.getUserMedia(constraints);
      
      // Accept call
      ws.send(JSON.stringify({
        type: 'call:accept',
        callId: data.callId
      }));
      
      // Create peer connection
      await createPeerConnection(data.callerId);
      
    } else {
      // Reject call
      ws.send(JSON.stringify({
        type: 'call:reject',
        callId: data.callId
      }));
    }
  }
  
  if (data.type === 'call:accepted') {
    currentCallId = data.callId;
    await createPeerConnection(data.receiverId);
    await createOffer();
  }
  
  if (data.type === 'call:offer') {
    await handleOffer(data.offer);
  }
  
  if (data.type === 'call:answer') {
    await handleAnswer(data.answer);
  }
  
  if (data.type === 'call:ice-candidate') {
    await handleIceCandidate(data.candidate);
  }
  
  if (data.type === 'call:ended' || data.type === 'call:rejected') {
    endCall();
  }
};

// Create WebRTC peer connection
async function createPeerConnection(remoteUserId) {
  peerConnection = new RTCPeerConnection(configuration);
  
  // Add local stream tracks
  localStream.getTracks().forEach(track => {
    peerConnection.addTrack(track, localStream);
  });
  
  // Handle incoming remote stream
  peerConnection.ontrack = (event) => {
    const remoteStream = event.streams[0];
    document.getElementById('remoteVideo').srcObject = remoteStream;
    document.getElementById('remoteAudio').srcObject = remoteStream;
  };
  
  // Handle ICE candidates
  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      ws.send(JSON.stringify({
        type: 'call:ice-candidate',
        targetUserId: remoteUserId,
        candidate: event.candidate,
        callId: currentCallId
      }));
    }
  };
}

// Create and send offer
async function createOffer() {
  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);
  
  ws.send(JSON.stringify({
    type: 'call:offer',
    receiverId: targetUserId,
    offer: offer,
    callId: currentCallId
  }));
}

// Handle received offer
async function handleOffer(offer) {
  await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
  const answer = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answer);
  
  ws.send(JSON.stringify({
    type: 'call:answer',
    callerId: callerUserId,
    answer: answer,
    callId: currentCallId
  }));
}

// Handle received answer
async function handleAnswer(answer) {
  await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
}

// Handle ICE candidate
async function handleIceCandidate(candidate) {
  await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
}

// End call
function endCall() {
  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
  }
  
  if (peerConnection) {
    peerConnection.close();
  }
  
  document.getElementById('localVideo').srcObject = null;
  document.getElementById('remoteVideo').srcObject = null;
  
  if (currentCallId) {
    ws.send(JSON.stringify({
      type: 'call:end',
      callId: currentCallId,
      targetUserId: remoteUserId
    }));
  }
  
  currentCallId = null;
}
```

---

## 🔧 Alternative Approaches

### Option 2: Third-Party Services (Easier but Paid)

If you want a faster implementation without managing WebRTC complexity:

#### A. **Agora.io**
- **Pros**: Easy SDK, handles everything, great documentation
- **Cons**: Paid after 10,000 free minutes/month
- **Best for**: Production apps with budget

#### B. **Twilio Video**
- **Pros**: Reliable, good support, easy integration
- **Cons**: More expensive than Agora
- **Best for**: Enterprise applications

#### C. **Daily.co**
- **Pros**: Simple API, embeddable, generous free tier
- **Cons**: Less customization
- **Best for**: Quick MVP

#### D. **Jitsi Meet**
- **Pros**: 100% free, open-source, self-hostable
- **Cons**: Requires separate server setup
- **Best for**: Privacy-focused apps

---

## 📊 Comparison Table

| Feature | WebRTC (DIY) | Agora | Twilio | Daily.co | Jitsi |
|---------|--------------|-------|--------|----------|-------|
| Cost | Free | Paid | Paid | Freemium | Free |
| Setup Complexity | High | Low | Low | Low | Medium |
| Customization | Full | Good | Good | Limited | Full |
| Scalability | Manual | Auto | Auto | Auto | Manual |
| TURN Server Needed | Yes* | No | No | No | No |

*For users behind NAT/firewalls

---

## 🚀 Recommended Implementation Path

### For Your Project, I Recommend:

**Phase 1: Quick MVP (1-2 weeks)**
- Use **Daily.co** or **Agora** SDK
- Integrate with your existing WebSocket for call signaling
- Store call logs in your database
- Test with real users

**Phase 2: Custom Solution (1-2 months)**
- Implement WebRTC with your WebSocket
- Set up TURN server (coturn) for NAT traversal
- Add features: call recording, screen sharing
- Optimize for mobile

### Why This Approach?
1. **Fast time-to-market**: Get calling working in days
2. **Learn from usage**: Understand user needs before building custom
3. **Cost-effective**: Free tier covers testing phase
4. **Easy migration**: Can switch to custom WebRTC later

---

## 🔐 Security Considerations

1. **Authentication**: ✅ You already have JWT tokens
2. **Authorization**: Verify users can call each other
3. **Rate Limiting**: Prevent call spam
4. **Encryption**: WebRTC uses DTLS/SRTP (built-in)
5. **TURN Server**: Use credentials for TURN access

---

## 📝 Additional Features to Consider

1. **Call History**: ✅ Already planned in schema
2. **Push Notifications**: For incoming calls when app is closed
3. **Call Recording**: Store for compliance/support
4. **Screen Sharing**: For support/collaboration
5. **Group Calls**: Multiple participants
6. **Call Quality Indicators**: Network stats
7. **Missed Call Notifications**: Via your existing notification system

---

## 🛠️ TURN Server Setup (Required for Production)

Most users are behind NAT/firewalls. You'll need a TURN server:

### Option 1: Use Free TURN Servers
```javascript
const configuration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { 
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject'
    }
  ]
};
```

### Option 2: Self-Host Coturn
```bash
# Install coturn
sudo apt-get install coturn

# Configure /etc/turnserver.conf
listening-port=3478
external-ip=YOUR_SERVER_IP
realm=yourdomain.com
user=username:password
```

---

## 📚 Resources

### Documentation:
- [WebRTC Official Docs](https://webrtc.org/getting-started/overview)
- [MDN WebRTC API](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API)
- [Simple Peer Library](https://github.com/feross/simple-peer)

### Tutorials:
- [WebRTC for Beginners](https://www.html5rocks.com/en/tutorials/webrtc/basics/)
- [Building a Video Chat App](https://www.youtube.com/watch?v=DvlyzDZDEq4)

### Testing:
- [WebRTC Samples](https://webrtc.github.io/samples/)
- [Test Your WebRTC](https://test.webrtc.org/)

---

## 💡 Next Steps

1. **Decide on approach**: Quick MVP (Agora/Daily) vs Custom (WebRTC)
2. **Update database**: Add Call model to Prisma schema
3. **Extend WebSocket**: Add call signaling handlers
4. **Build frontend**: Implement call UI and WebRTC logic
5. **Test thoroughly**: Different networks, devices, browsers
6. **Deploy**: Set up TURN server for production

---

## ❓ Questions to Consider

1. **Budget**: Can you afford paid services or need free solution?
2. **Timeline**: Need it quickly or can invest time in custom?
3. **Scale**: How many concurrent calls expected?
4. **Features**: Just 1-on-1 or need group calls?
5. **Recording**: Need to record calls?
6. **Mobile**: Need native mobile apps or web-only?

---

## 🎯 Summary

Your system is **well-positioned** for adding audio/video calls:
- ✅ WebSocket infrastructure exists
- ✅ User authentication working
- ✅ Database ready for extension
- ✅ Online presence tracking available

**Recommended First Step**: 
Start with **Agora.io** or **Daily.co** for quick implementation, then migrate to custom WebRTC if needed.

**Estimated Timeline**:
- With third-party SDK: 1-2 weeks
- Custom WebRTC: 4-6 weeks

**Would you like me to help you implement any specific approach?**
