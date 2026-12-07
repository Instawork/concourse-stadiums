import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const root = document.getElementById('root')!
const edition = <StrictMode><App /></StrictMode>
if (root.hasAttribute('data-prerendered')) hydrateRoot(root, edition)
else createRoot(root).render(edition)
