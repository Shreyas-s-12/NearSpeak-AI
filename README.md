# Near Speak

Breaking communication barriers for everyone.

## Overview

Near Speak is a web application designed to help patients with speech difficulties communicate effectively. It provides real-time speech-to-text conversion and allows guardians to assist remotely through a connected session system.

## Features

- **Speech to Text**: Convert speech to text in real-time using Web Speech API
- **Multi-language Support**: Support for 20+ languages and dialects
- **Patient Mode**: Dedicated interface for patients to communicate
- **Guardian Mode**: Allow guardians to join sessions and assist remotely
- **Session Management**: Create and join communication sessions

## Project Structure

```
nearspeak/
├── frontend/                 # React frontend application
│   ├── src/
│   │   ├── components/       # Reusable React components
│   │   ├── pages/           # Page components
│   │   │   ├── Landing.jsx  # Home/landing page
│   │   │   ├── RoleSelect.jsx # Role selection page
│   │   │   ├── Patient.jsx  # Patient mode page
│   │   │   └── Guardian.jsx # Guardian mode page
│   │   ├── utils/           # Utility functions
│   │   │   ├── speech.js    # Speech recognition utilities
│   │   │   └── language.js  # Language utilities
│   │   ├── App.jsx          # Main App component
│   │   ├── main.jsx         # Entry point
│   │   └── index.css        # Global styles
│   ├── public/              # Public assets
│   ├── package.json         # Frontend dependencies
│   └── vite.config.js       # Vite configuration
│
├── backend/                  # Flask backend API
│   ├── app.py               # Main Flask application
│   ├── utils/
│   │   └── logic.py         # Business logic functions
│   └── requirements.txt      # Backend dependencies
│
└── README.md                 # This file
```

## Getting Started

### Prerequisites

- Node.js 18+ 
- Python 3.8+

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open your browser and visit `http://localhost:5177`

### Backend Setup

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```

2. Create a virtual environment (optional but recommended):
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Start the Flask server:
   ```bash
   python app.py
   ```

5. The API will be available at `http://localhost:5000`

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Health check |
| `/api/speech/process` | POST | Process speech to text |
| `/api/session/create` | POST | Create a new session |
| `/api/session/<id>/join` | POST | Join a session |
| `/api/session/<id>/message` | POST | Send a message |
| `/api/session/<id>/messages` | GET | Get session messages |

## Technologies Used

### Frontend
- React 18
- React Router DOM
- Vite
- Web Speech API

### Backend
- Flask
- Flask-CORS

## Browser Support

- Chrome (recommended)
- Edge
- Safari
- Firefox

Note: Speech recognition requires a modern browser with Web Speech API support.

## License

MIT License
