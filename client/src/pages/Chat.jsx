import React, { useEffect, useState, useRef } from "react"; // UPDATED
import { useNavigate } from "react-router-dom";
import { // UPDATED
  collection, addDoc, onSnapshot, query, orderBy, // UPDATED
  doc, setDoc, serverTimestamp, // UPDATED
} from "firebase/firestore"; // UPDATED
import { db } from "../firebase";
import api from "../api";

export default function Chat({ user, setUser }) {
  const [rooms, setRooms] = useState([]);
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [otherTyping, setOtherTyping] = useState(false);
  const navigate = useNavigate();
  const typingState = useRef(false); // UPDATED

  const fetchRooms = async () => {
    try {
      const res = await api.get("/rooms/userrooms");
      if (res.data.success) setRooms(res.data.data);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { fetchRooms(); }, []);

  useEffect(() => {
    if (!searchTerm.trim()) { setSearchResults([]); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/users/search?searchTerm=${encodeURIComponent(searchTerm)}`);
        if (res.data.success) setSearchResults(res.data.data);
      } catch (err) { console.error(err); }
    }, 200);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    if (!selectedRoom) return;
    const q = query( // UPDATED
      collection(db, "messages", selectedRoom._id, "items"), // UPDATED
      orderBy("timestamp", "asc") // UPDATED
    ); // UPDATED
    const unsubMessages = onSnapshot(q, (snapshot) => { // UPDATED
      setMessages(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))); // UPDATED
    }, (err) => console.error("Messages error:", err)); // UPDATED

    const otherUser = selectedRoom.users.find((u) => u._id !== user._id);
    let unsubTyping = () => {};
    if (otherUser) {
      unsubTyping = onSnapshot( // UPDATED
        doc(db, "typing", `${selectedRoom._id}_${otherUser._id}`), // UPDATED
        (snap) => setOtherTyping(Boolean(snap.data()?.isTyping)) // UPDATED
      ); // UPDATED
    }
    return () => { unsubMessages(); unsubTyping(); };
  }, [selectedRoom, user._id]);

  const handleSelectUser = async (otherUserId) => {
    try {
      const res = await api.post("/rooms/init", { otheruser: otherUserId });
      if (res.data.success) {
        setIsSearchOpen(false);
        setSearchTerm("");
        setSearchResults([]);
        await fetchRooms();
        setSelectedRoom(res.data.data);
      }
    } catch (err) { console.error(err); }
  };

  const handleTyping = (value) => { // UPDATED
    setMessageText(value); // UPDATED
    if (!selectedRoom) return; // UPDATED
    const isTyping = value.length > 0; // UPDATED
    if (typingState.current === isTyping) return; // UPDATED
    typingState.current = isTyping; // UPDATED
    setDoc(doc(db, "typing", `${selectedRoom._id}_${user._id}`), { // UPDATED
      isTyping, // UPDATED
      timestamp: serverTimestamp(), // UPDATED
    }).catch(console.error); // UPDATED
  }; // UPDATED

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageText.trim() || !selectedRoom) return;
    const text = messageText;
    setMessageText("");
    typingState.current = false; // UPDATED
    try { // UPDATED
      await addDoc(collection(db, "messages", selectedRoom._id, "items"), { // UPDATED
        content: text,
        senderId: user._id,
        timestamp: serverTimestamp(),
      }); // UPDATED
      setDoc(doc(db, "typing", `${selectedRoom._id}_${user._id}`), { // UPDATED
        isTyping: false,
        timestamp: serverTimestamp(),
      }).catch(console.error); // UPDATED
    } catch (err) { // UPDATED
      console.error("Send failed:", err); // UPDATED
      setMessageText(text); // UPDATED
    } // UPDATED
  };

  const handleLogout = async () => {
    try { await api.get("/users/logout"); }
    finally { setUser(null); navigate("/login"); }
  };

  const getOtherUser = (room) =>
    room.users.find((u) => u._id !== user._id) || room.users[0];

  return (
    <div id="chat-layout" className="flex h-screen bg-gray-100">
      <div className="w-80 bg-white border-r flex flex-col">
        <div className="bg-purple-700 text-white p-4 flex justify-between items-center">
          <div>
            <div id="user-name" className="font-semibold">{user.fullName}</div>
            <div id="user-username" className="text-xs opacity-90">@{user.username}</div>
          </div>
          <button id="logout-button" onClick={handleLogout}
            className="text-sm bg-purple-800 px-2 py-1 rounded">Logout</button>
        </div>
        <div className="p-3">
          <button id="new-chat-button" onClick={() => setIsSearchOpen(true)}
            className="w-full bg-blue-600 text-white py-2 rounded font-medium">
            + New Chat
          </button>
        </div>
        <div id="chat-rooms-list" className="flex-1 overflow-y-auto">
          {rooms.length === 0 ? (
            <p className="text-center text-gray-400 text-sm mt-10">No conversations yet</p>
          ) : (
            rooms.map((room) => {
              const other = getOtherUser(room);
              return (
                <button key={room._id} id={`room-${room._id}`}
                  onClick={() => setSelectedRoom(room)}
                  className={`w-full text-left p-3 border-b hover:bg-gray-50 flex items-center gap-3 ${
                    selectedRoom?._id === room._id ? "bg-blue-50" : ""}`}>
                  <div className="font-medium">{other?.fullName}</div>
                  <div className="text-xs text-gray-500">@{other?.username}</div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div id="chat-window" className="flex-1 flex flex-col">
        {!selectedRoom ? (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            No chat selected
          </div>
        ) : (
          <>
            <div className="bg-white p-4 border-b font-semibold">
              {getOtherUser(selectedRoom)?.fullName}
            </div>
            <div className="flex-1 p-4 overflow-y-auto space-y-2">
              {messages.map((msg) => (
                <div key={msg.id}
                  className={`p-2 rounded max-w-md ${
                    msg.senderId === user._id
                      ? "bg-blue-600 text-white ml-auto" : "bg-white border"}`}>
                  {msg.content}
                </div>
              ))}
              {otherTyping && (
                <div id="typing-indicator" className="text-xs text-gray-500 italic">
                  Typing...
                </div>
              )}
            </div>
            <form onSubmit={handleSendMessage} className="p-3 bg-white border-t flex gap-2">
              <input id="message-input" type="text" placeholder="Type your message..."
                value={messageText}
                onChange={(e) => handleTyping(e.target.value)}
                className="flex-1 border rounded px-3 py-2" />
              <button id="send-button" type="submit"
                className="bg-blue-600 text-white px-4 py-2 rounded">Send</button>
            </form>
          </>
        )}
      </div>

      {isSearchOpen && (
        <div id="user-search-modal"
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
          <div className="bg-white rounded-lg w-96 overflow-hidden shadow-lg">
            <div className="bg-blue-600 text-white px-4 py-3 flex justify-between items-center">
              <span className="font-semibold">Find People to Chat</span>
              <button id="close-search" onClick={() => setIsSearchOpen(false)}>✕</button>
            </div>
            <div className="p-4">
              <input id="search-input" type="text" autoFocus
                placeholder="Search by username or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full border rounded px-3 py-2 mb-3" />
              <div id="search-results-list" className="max-h-60 overflow-y-auto space-y-2">
                {searchResults.map((u) => (
                  <div key={u._id} id={`user-result-${u._id}`}
                    onClick={() => handleSelectUser(u._id)}
                    className="p-2 hover:bg-gray-100 rounded cursor-pointer">
                    <div className="font-medium">{u.fullName}</div>
                    <div className="text-xs text-gray-500">@{u.username} • {u.email}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}