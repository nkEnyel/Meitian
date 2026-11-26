import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './lib/logger'
import './index.css'
import { initBuildFlags } from './lib/buildFlags'
import App from './App.tsx'
import { TRPCProvider } from './providers/trpc'

void initBuildFlags()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <TRPCProvider>
        <App />
      </TRPCProvider>
    </BrowserRouter>
  </StrictMode>,
)
