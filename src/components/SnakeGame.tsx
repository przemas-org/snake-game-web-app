import { useState, useEffect, useCallback, useRef } from 'react'
import './SnakeGame.css'

type Position = {
  x: number
  y: number
}

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'

const GRID_SIZE = 16
const CELL_SIZE = 25
const INITIAL_SPEED = 150

export default function SnakeGame() {
  const [snake, setSnake] = useState<Position[]>([{ x: 10, y: 10 }])
  const [food, setFood] = useState<Position>({ x: 15, y: 15 })
  const [direction, setDirection] = useState<Direction>('RIGHT')
  const [isGameOver, setIsGameOver] = useState(false)
  const [score, setScore] = useState(0)
  const wsRef = useRef<WebSocket | null>(null)

  // Initialize WebSocket connection
  useEffect(() => {
    wsRef.current = new WebSocket('ws://localhost:3001')

    wsRef.current.onopen = () => {
      console.log('Connected to server')
    }

    wsRef.current.onerror = (error) => {
      console.error('WebSocket error:', error)
    }

    return () => {
      wsRef.current?.close()
    }
  }, [])

  const generateFood = useCallback((): Position => {
    const newFood = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE)
    }
    // Ensure food doesn't spawn on snake
    return snake.some(segment => segment.x === newFood.x && segment.y === newFood.y)
      ? generateFood()
      : newFood
  }, [snake])

  const moveSnake = useCallback(() => {
    if (isGameOver) return

    setSnake(currentSnake => {
      const head = currentSnake[0]
      const newHead = { ...head }

      switch (direction) {
        case 'UP':
          newHead.y = (newHead.y - 1 + GRID_SIZE) % GRID_SIZE
          break
        case 'DOWN':
          newHead.y = (newHead.y + 1) % GRID_SIZE
          break
        case 'LEFT':
          newHead.x = (newHead.x - 1 + GRID_SIZE) % GRID_SIZE
          break
        case 'RIGHT':
          newHead.x = (newHead.x + 1) % GRID_SIZE
          break
      }

      // Check if snake hits itself
      if (currentSnake.some(segment => segment.x === newHead.x && segment.y === newHead.y)) {
        setIsGameOver(true)
        // Notify server about game over
        wsRef.current?.send(JSON.stringify({ type: 'gameOver', score }))
        return currentSnake
      }

      const newSnake = [newHead, ...currentSnake]

      // Check if snake eats food
      if (newHead.x === food.x && newHead.y === food.y) {
        setScore(s => s + 1)
        setFood(generateFood())
      } else {
        newSnake.pop()
      }

      return newSnake
    })
  }, [direction, food, generateFood, isGameOver, score])

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Prevent default scrolling behavior for arrow keys
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
      }

      switch (e.key) {
        case 'ArrowUp':
          if (direction !== 'DOWN') setDirection('UP')
          break
        case 'ArrowDown':
          if (direction !== 'UP') setDirection('DOWN')
          break
        case 'ArrowLeft':
          if (direction !== 'RIGHT') setDirection('LEFT')
          break
        case 'ArrowRight':
          if (direction !== 'LEFT') setDirection('RIGHT')
          break
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [direction])

  useEffect(() => {
    const gameInterval = setInterval(moveSnake, INITIAL_SPEED)
    return () => clearInterval(gameInterval)
  }, [moveSnake])

  const resetGame = () => {
    setSnake([{ x: 10, y: 10 }])
    setFood(generateFood())
    setDirection('RIGHT')
    setIsGameOver(false)
    setScore(0)
    // Notify server about new game
    wsRef.current?.send(JSON.stringify({ type: 'gameStart' }))
  }

  // Send initial gameStart message when component mounts
  useEffect(() => {
    const timer = setTimeout(() => {
      wsRef.current?.send(JSON.stringify({ type: 'gameStart' }))
    }, 1000) // Wait for WebSocket connection to establish
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="snake-game">
      <div className="game-info">
        <span>Score: {score}</span>
        {isGameOver && (
          <div className="game-over">
            <h2>Game Over!</h2>
            <button onClick={resetGame}>Play Again</button>
          </div>
        )}
      </div>
      <div 
        className="game-board"
        style={{
          width: GRID_SIZE * CELL_SIZE,
          height: GRID_SIZE * CELL_SIZE,
        }}
      >
        {snake.map((segment, index) => (
          <div
            key={index}
            className="snake-segment"
            style={{
              left: segment.x * CELL_SIZE,
              top: segment.y * CELL_SIZE,
              width: CELL_SIZE,
              height: CELL_SIZE,
            }}
          />
        ))}
        <div
          className="food"
          style={{
            left: food.x * CELL_SIZE,
            top: food.y * CELL_SIZE,
            width: CELL_SIZE,
            height: CELL_SIZE,
          }}
        />
      </div>
    </div>
  )
} 