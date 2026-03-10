import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import { EngagementIcon } from './components'

function App() {
  const [isActive, setIsActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      setIsActive(!isActive);
    }, 1000);
  };

  return (
    <div className="insight-ai-root" style={{ padding: '24px' }}>
      <h1 style={{ marginBottom: '16px', color: '#0a66c2' }}>InsightAI</h1>
      <p style={{ marginBottom: '24px', color: '#495057' }}>
        Extension Development Mode
      </p>

      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '16px',
        background: '#f8f9fa',
        borderRadius: '8px'
      }}>
        <span style={{ color: '#6c757d' }}>Engagement Icon Demo:</span>
        <EngagementIcon
          onClick={handleClick}
          isActive={isActive}
          isLoading={isLoading}
        />
        <span style={{ fontSize: '12px', color: '#adb5bd' }}>
          {isLoading ? 'Loading...' : isActive ? 'Active' : 'Click me!'}
        </span>
      </div>
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
