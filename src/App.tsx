import React from 'react';
import SnakeGame from './components/SnakeGame'
import './App.css'

function App() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Snake Game</h1>
      </header>
      <main className="app-main">
        <SnakeGame />
      </main>
    </div>
  )
}

export default App
