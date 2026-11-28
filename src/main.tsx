import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './styles/theme.css';
import "./theme.css";
import { getInitialTheme } from "./useTheme";
import { mountThemeToggle } from "./mountThemeToggle";
document.documentElement.dataset.theme = getInitialTheme();
mountThemeToggle();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
import { mountMusicDock } from "./music/mountMusicDock";
mountMusicDock();
import "./darkTextFix";
