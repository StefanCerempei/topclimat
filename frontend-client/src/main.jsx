import React from 'react';
import ReactDOM from 'react-dom/client';
// Fonturi găzduite pe serverul nostru (nu de pe Google). Ambele au chirilică și diacritice românești.
import '@fontsource-variable/unbounded';
import '@fontsource-variable/onest';
import App from './App.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);
