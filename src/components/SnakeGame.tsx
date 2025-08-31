import React, { useState, useEffect, useCallback, useRef } from 'react'
import { GameWebSocket } from '../services/GameWebSocket'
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
  const gameWsRef = useRef<GameWebSocket | null>(null)
  const snakeRef = useRef<Position[]>([{ x: 10, y: 10 }])

  // Keep a ref to latest snake to validate direction changes in callbacks
  useEffect(() => {
    snakeRef.current = snake
  }, [snake])

  const getNextHeadPosition = useCallback((currentHead: Position, newDirection: Direction): Position => {
    switch (newDirection) {
      case 'UP':
        return { x: currentHead.x, y: (currentHead.y - 1 + GRID_SIZE) % GRID_SIZE }
      case 'DOWN':
        return { x: currentHead.x, y: (currentHead.y + 1) % GRID_SIZE }
      case 'LEFT':
        return { x: (currentHead.x - 1 + GRID_SIZE) % GRID_SIZE, y: currentHead.y }
      case 'RIGHT':
        return { x: (currentHead.x + 1) % GRID_SIZE, y: currentHead.y }
    }
  }, [])

  const isOppositeDirection = useCallback((a: Direction, b: Direction): boolean => {
    return (
      (a === 'UP' && b === 'DOWN') ||
      (a === 'DOWN' && b === 'UP') ||
      (a === 'LEFT' && b === 'RIGHT') ||
      (a === 'RIGHT' && b === 'LEFT')
    )
  }, [])

  // Only allow turns that do not immediately collide with the current snake body
  const canChangeToDirection = useCallback((newDirection: Direction, currentDirection: Direction): boolean => {
    if (isOppositeDirection(newDirection, currentDirection)) return false
    const currentHead = snakeRef.current[0]
    const nextHead = getNextHeadPosition(currentHead, newDirection)
    const willHitBody = snakeRef.current.some(segment => segment.x === nextHead.x && segment.y === nextHead.y)
    return !willHitBody
  }, [getNextHeadPosition, isOppositeDirection])

  // Create board snapshot: 258 bytes total
  // Byte 0: Food X position, Byte 1: Food Y position
  // Bytes 2-257: 256 bytes for 16x16 grid (0=empty, 1=snake body)
  const createBoardSnapshot = useCallback((currentSnake: Position[], currentFood: Position): Uint8Array => {
    const snapshot = new Uint8Array(258);
    
    // Set food position (bytes 0 and 1)
    snapshot[0] = currentFood.x;
    snapshot[1] = currentFood.y;
    
    // Create snake body lookup for efficient checking
    const snakeSet = new Set<string>();
    currentSnake.forEach(segment => {
      snakeSet.add(`${segment.x},${segment.y}`);
    });
    
    // Fill grid data (bytes 2-257)
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const cellIndex = 2 + (y * GRID_SIZE + x);
        snapshot[cellIndex] = snakeSet.has(`${x},${y}`) ? 1 : 0;
      }
    }
    
    return snapshot;
  }, []);

  // Initialize WebSocket connection
  useEffect(() => {
    gameWsRef.current = new GameWebSocket()
    gameWsRef.current.connect()

    // Set up direction change handler for server messages
    gameWsRef.current.setOnDirectionChange((newDirection) => {
      setDirection(currentDirection => (
        canChangeToDirection(newDirection as Direction, currentDirection)
          ? (newDirection as Direction)
          : currentDirection
      ))
    })

    return () => {
      gameWsRef.current?.disconnect()
    }
  }, [canChangeToDirection])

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
        gameWsRef.current?.sendGameOver(score)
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
          if (canChangeToDirection('UP', direction)) setDirection('UP')
          break
        case 'ArrowDown':
          if (canChangeToDirection('DOWN', direction)) setDirection('DOWN')
          break
        case 'ArrowLeft':
          if (canChangeToDirection('LEFT', direction)) setDirection('LEFT')
          break
        case 'ArrowRight':
          if (canChangeToDirection('RIGHT', direction)) setDirection('RIGHT')
          break
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [direction, canChangeToDirection])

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
    gameWsRef.current?.sendGameStart()
  }

  // Send initial gameStart message when component mounts
  useEffect(() => {
    const timer = setTimeout(() => {
      gameWsRef.current?.sendGameStart()
    }, 1000) // Wait for WebSocket connection to establish
    return () => clearTimeout(timer)
  }, [])

  // Send score updates to server whenever score changes
  useEffect(() => {
    if (score > 0) { // Only send updates after the initial score of 0
      gameWsRef.current?.sendScoreUpdate(score)
    }
  }, [score])

  // Send board snapshot whenever snake position changes
  useEffect(() => {
    const snapshot = createBoardSnapshot(snake, food);
    gameWsRef.current?.sendBoardSnapshot(snapshot);
  }, [snake, food, createBoardSnapshot])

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
