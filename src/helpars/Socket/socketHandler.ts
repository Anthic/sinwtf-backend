// src/socket/chatSocket.ts
import WebSocket, { WebSocketServer } from "ws";
import prisma from "../../shared/prisma";
import { socketAuth } from "./socketAuth";
import { ChatServices } from "../../app/modules/Chat/chat.service";
import { NotificationService } from "../../app/modules/Notification/notification.servive";

interface Presence {
  ws: WebSocket;
  status: "active" | "inactive";
  lastSeen: Date | null;
}

export const connectedUsers = new Map<string, Presence>();

export function initializeWebSocket(server: any) {
  const wss = new WebSocketServer({ server, path: "/ws/" });
  console.log("✅ WebSocket server running");

  wss.on("connection", async (ws: WebSocket, req) => {
    try {
      const token = req.headers["authorization"] as string;

      if (!token) {
        ws.send(JSON.stringify({ type: "error", message: "Unauthorized" }));
        ws.close();
        return;
      }

      // Authenticate user
      const verifiedUser = await socketAuth(token);
      const senderId = verifiedUser.id;

      // Save presence
      connectedUsers.set(senderId, {
        ws,
        status: "active",
        lastSeen: null,
      });

      console.log(`🟢 User ${senderId} connected`);

      ws.send(
        JSON.stringify({
          type: "connected",
          message: `User ${senderId} authenticated & connected`,
        }),
      );

      // --------- HANDLE INCOMING MESSAGES ----------
      ws.on("message", async (msg) => {
        try {
          const data = JSON.parse(msg.toString());

          // ===== SEND MESSAGE ===== //
          if (data.type === "sendMessage") {
            const { receiverId, message, fileUrls } = data;

            // Save the message
            const chatResponse = await ChatServices.sendMessage(
              senderId,
              receiverId,
              message,
              fileUrls,
            );

            // Send back to sender (ack)
            ws.send(
              JSON.stringify({
                type: "sendMessage",
                data: chatResponse,
              }),
            );

            // Send to receiver if online
            const receiverPresence = connectedUsers.get(receiverId);
            if (receiverPresence) {
              receiverPresence.ws.send(
                JSON.stringify({
                  type: "newMessage",
                  data: chatResponse,
                }),
              );
            }
          }

          // ===== Create Offer ===== //
          if (data.type === "createOffer") {
            const {
              receiverId,
              title,
              description,
              price,
              scheduledDate,
              scheduledTime,
              estimatedArrival,
              estimatedWorkTime,
              location,
            } = data;

            const response = await ChatServices.sendOffer(
              senderId,
              receiverId,
              title,
              description,
              price,
              scheduledDate,
              scheduledTime,
              estimatedArrival,
              estimatedWorkTime,
              location,
            );

            // Only send response if offer was created
            if (response) {
              // Send back to sender (ack)
              ws.send(
                JSON.stringify({
                  type: "newOffer",
                  data: response,
                  createdAt: new Date().toISOString(),
                }),
              );

              // Send to receiver if online
              const receiverPresence = connectedUsers.get(receiverId);
              if (receiverPresence) {
                receiverPresence.ws.send(
                  JSON.stringify({
                    type: "newOffer",
                    data: response,
                    createdAt: new Date().toISOString(),
                  }),
                );
              }
            }
          }

          // ===== Accept Offer ===== //
          if (data.type === "acceptOrRejectOffer") {
            const { offerId, status, cleanerId } = data;

            const response = await ChatServices.AcceptOrRejectOffer(
              senderId,
              offerId,
              status,
            );

            // Send back to sender (ack)
            ws.send(
              JSON.stringify({
                type: "acceptOffer",
                data: response,
                createdAt: new Date().toISOString(),
              }),
            );

            // Send to receiver if online
            const receiverPresence = connectedUsers.get(cleanerId);
            if (receiverPresence) {
              receiverPresence.ws.send(
                JSON.stringify({
                  type: "acceptOffer",
                  data: response,
                  createdAt: new Date().toISOString(),
                }),
              );
            }
          }

          // ===== LOAD Chat List ===== //
          if (data.type === "loadChatList") {
            const { page = 1, limit = 20 } = data;
            const response = await ChatServices.loadChatList(
              senderId,
              page,
              limit,
            );

            ws.send(
              JSON.stringify({
                type: "chatList",
                data: response,
              }),
            );
          }

          // ===== LOAD Orders Chat List ===== //
          if (data.type === "loadOrdersChatList") {
            const { page = 1, limit = 20 } = data;
            const response = await ChatServices.OrdersChatList(
              senderId,
              page,
              limit,
            );

            ws.send(
              JSON.stringify({
                type: "ordersChatList",
                data: response,
              }),
            );
          }

          // ===== Read Chat ===== //
          if (data.type === "readChat") {
            const { chatId } = data;
            const response = await ChatServices.ReadChat(chatId, senderId);

            ws.send(
              JSON.stringify({
                type: "readChat",
                data: response,
              }),
            );
          }

          // ===== LOAD MESSAGES BETWEEN TWO USERS ===== //
          if (data.type === "loadMessages") {
            const { receiverId, page = 1, limit = 20 } = data;

            const response = await ChatServices.loadMessages(
              senderId,
              receiverId,
              page,
              limit,
            );

            ws.send(
              JSON.stringify({
                type: "messages",
                data: response,
              }),
            );
          }

          // ===== USER TYPING ===== //
          if (data.type === "startTyping") {
            const { receiverId, chatId } = data;

            // Check if receiver is online
            const receiverPresence = connectedUsers.get(receiverId);

            if (receiverPresence) {
              receiverPresence.ws.send(
                JSON.stringify({
                  type: "startTyping",
                  senderId: senderId,
                  chatId: chatId,
                  timestamp: new Date().toISOString(),
                }),
              );
            }
          }

          // ===== USER STOPPED TYPING ===== //
          if (data.type === "stoppedTyping") {
            const { receiverId, chatId } = data;

            // Check if receiver is online
            const receiverPresence = connectedUsers.get(receiverId);

            if (receiverPresence) {
              receiverPresence.ws.send(
                JSON.stringify({
                  type: "stoppedTyping",
                  senderId: senderId,
                  chatId: chatId,
                  timestamp: new Date().toISOString(),
                }),
              );
            }
          }

          // ===== CREATE CALL ===== //
          if (data.type === "createCall") {
            const { receiverId } = data;

            const response = await ChatServices.CreateCall(
              senderId,
              receiverId,
            );

            // Check if receiver is online
            const receiverPresence = connectedUsers.get(receiverId);

            // Acknowledge to sender
            ws.send(
              JSON.stringify({
                type: "createCall",
                data: response,
                createdAt: new Date().toISOString(),
              }),
            );

            // Send to receiver if online
            if (receiverPresence) {
              receiverPresence.ws.send(
                JSON.stringify({
                  type: "incomingCall",
                  senderId: senderId,
                  call: response,
                  timestamp: new Date().toISOString(),
                }),
              );
            }
          }

          // ===== ACCEPT CALL ===== //
          if (data.type === "updateCallStatus") {
            const { callId, status, senderId } = data;

            const response = await ChatServices.UpdateCallStatus(
              callId,
              status,
            );

            // Check if receiver is online
            const receiverPresence = connectedUsers.get(response.senderId);

            if (receiverPresence) {
              receiverPresence.ws.send(
                JSON.stringify({
                  type: "updateCallStatus",
                  senderId: senderId,
                  data: response,
                  timestamp: new Date().toISOString(),
                }),
              );
            }

            ws.send(
              JSON.stringify({
                type: "updateCallStatus",
                data: response,
                createdAt: new Date().toISOString(),
              }),
            );
          }

          // ===== MANUAL DISCONNECT ===== //
          if (data.type === "disconnect") {
            const presence = connectedUsers.get(senderId);
            if (presence) presence.ws.close();
          }
        } catch (error) {
          console.error("❌ Error:", error);
          ws.send(JSON.stringify({ type: "error", message: "Invalid data" }));
        }
      });

      // --------- SOCKET CLOSE ----------
      ws.on("close", async () => {
        const presence = connectedUsers.get(senderId);
        if (presence) {
          connectedUsers.delete(senderId);
          presence.lastSeen = new Date();

          await prisma.user.update({
            where: { id: senderId },
            data: {
              isOnline: false,
              lastSeen: presence.lastSeen,
            },
          });

          console.log(
            `🔴 User ${senderId} disconnected. Last seen: ${presence.lastSeen}`,
          );
        }
      });
    } catch (err: any) {
      console.error("❌ WS Auth Error:", err.message);
      ws.send(JSON.stringify({ type: "error", message: "Unauthorized" }));
      ws.close();
    }
  });
}
