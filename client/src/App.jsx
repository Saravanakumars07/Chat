import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./App.css";
import api from "./api";
import Register from "./pages/Register";
import Login from "./pages/Login";
import Chat from "./pages/Chat";
function Protected() {
  const [user, setUser] = useState(undefined);
  useEffect(() => {
    api.get("/users/me")
      .then(res => setUser(res.data.success ? res.data.data : null))
      .catch(() => setUser(null));
  }, []);
  if (user === undefined) return <p>Loading...</p>;
  if (!user) return <Navigate to="/login" />;
  return <Chat user={user} setUser={setUser} />;
}
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Protected />} />
        <Route path="*" element={<Navigate to="/login" />} />
      </Routes>
    </BrowserRouter>
  );
}