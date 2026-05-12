import React, { useState } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import ChatRoom from './pages/ChatRoom';
import JoinRoom from './pages/JoinRoom';

function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/join" element={<JoinRoom />} />
        <Route path="/room/:roomCode" element={<ChatRoom />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
