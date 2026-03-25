import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Globe, 
  Volume2, 
  Clock, 
  Bell, 
  AlertTriangle,
  User,
  Cloud,
  Mic,
  Trash2,
  Play,
  StopCircle
} from 'lucide-react';
import { getIndianLanguages, getInternationalLanguages } from '../utils/language';

function Settings() {
  const navigate = useNavigate();
  
  // Load settings from localStorage or use defaults
  const [settings, setSettings] = useState({
    language: localStorage.getItem('language') || 'en-US',
    voice: localStorage.getItem('voice') || 'female',
    tone: localStorage.getItem('tone') || 'calm',
    autoDispatch: localStorage.getItem('autoDispatch') === 'true',
    emergencyTimeout: parseInt(localStorage.getItem('emergencyTimeout')) || 60,
    autoTrigger: localStorage.getItem('autoTrigger') === 'true',
    autoTriggerTimeout: parseInt(localStorage.getItem('autoTriggerTimeout')) || 20,
    useGoogleCloudTTS: localStorage.getItem('useGoogleCloudTTS') === 'true'
  });
  
  // Voice recording state
  const [recordings, setRecordings] = useState(() => {
    const saved = localStorage.getItem('voiceRecordings');
    return saved ? JSON.parse(saved) : {};
  });
  const [isRecording, setIsRecording] = useState(false);
  const [recordingPhrase, setRecordingPhrase] = useState('');
  const [mediaRecorder, setMediaRecorder] = useState(null);
  
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [showTimeoutDropdown, setShowTimeoutDropdown] = useState(false);
  const [sessionId, setSessionId] = useState(localStorage.getItem('sessionId') || '');
  
  const indianLanguages = getIndianLanguages();
  const internationalLanguages = getInternationalLanguages();

  const timeoutOptions = [30, 60, 90, 120, 180];

  // Save settings to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('language', settings.language);
    localStorage.setItem('voice', settings.voice);
    localStorage.setItem('tone', settings.tone);
    localStorage.setItem('autoDispatch', settings.autoDispatch);
    localStorage.setItem('emergencyTimeout', settings.emergencyTimeout);
    localStorage.setItem('autoTrigger', settings.autoTrigger);
    localStorage.setItem('autoTriggerTimeout', settings.autoTriggerTimeout);
    localStorage.setItem('useGoogleCloudTTS', settings.useGoogleCloudTTS);
  }, [settings]);

  // Save recordings to localStorage
  useEffect(() => {
    localStorage.setItem('voiceRecordings', JSON.stringify(recordings));
  }, [recordings]);

  // Recording functions
  const startRecording = async (phrase) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setRecordings(prev => ({
            ...prev,
            [phrase]: reader.result
          }));
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach(track => track.stop());
      };
      
      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
      setRecordingPhrase(phrase);
    } catch (error) {
      console.error('Error starting recording:', error);
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.stop();
      setIsRecording(false);
      setRecordingPhrase('');
    }
  };

  const deleteRecording = (phrase) => {
    setRecordings(prev => {
      const updated = { ...prev };
      delete updated[phrase];
      return updated;
    });
  };

  const handleGenerateNewSessionId = () => {
    const newSessionId = Math.random().toString(36).substring(2, 10).toUpperCase();
    localStorage.setItem('sessionId', newSessionId);
    setSessionId(newSessionId);
  };

  const getVoiceLabel = () => {
    return settings.voice === 'male' ? 'Male' : 'Female';
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="px-6 pt-6 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate('/patient')}
            className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Settings
          </h2>
          <div className="w-9" />
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-6 py-6 space-y-6 overflow-y-auto">
        
        {/* Session ID Section */}
        <div className="card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
              <User className="w-5 h-5 text-gray-900 dark:text-white" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Session ID
            </h3>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
            Share this ID with your guardian to connect
          </p>
          <div className="flex items-center gap-3">
            <div className="flex-1 bg-gray-100 dark:bg-gray-800 rounded-xl px-4 py-3">
              <p className="font-mono text-lg font-bold text-gray-900 dark:text-white tracking-wider">
                {sessionId || 'Generating...'}
              </p>
            </div>
            <button
              onClick={handleGenerateNewSessionId}
              className="btn-secondary px-4 py-3"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Language Selection */}
        <div className="card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
              <Globe className="w-5 h-5 text-gray-900 dark:text-white" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Language
            </h3>
          </div>
          <div className="relative">
            <button
              onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
              className="w-full input-field flex items-center justify-between"
            >
              <span>
                {indianLanguages.find(l => l.code === settings.language)?.name 
                  || internationalLanguages.find(l => l.code === settings.language)?.name 
                  || 'Select Language'}
              </span>
              <svg 
                className={`w-5 h-5 transition-transform ${showLanguageDropdown ? 'rotate-180' : ''}`} 
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            
            {showLanguageDropdown && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-900 border-2 border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg z-10 max-h-64 overflow-y-auto">
                <div className="border-b border-gray-200 dark:border-gray-700">
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase bg-gray-50 dark:bg-gray-800">
                    Indian Languages
                  </div>
                  {indianLanguages.map(lang => (
                    <button
                      key={lang.code}
                      onClick={() => {
                        setSettings({ ...settings, language: lang.code });
                        setShowLanguageDropdown(false);
                      }}
                      className={`w-full px-4 py-3 text-left hover:bg-gray-100 dark:hover:bg-gray-800 ${
                        settings.language === lang.code ? 'bg-gray-100 dark:bg-gray-800 font-semibold' : ''
                      }`}
                    >
                      {lang.name}
                    </button>
                  ))}
                </div>
                <div>
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase bg-gray-50 dark:bg-gray-800">
                    International
                  </div>
                  {internationalLanguages.map(lang => (
                    <button
                      key={lang.code}
                      onClick={() => {
                        setSettings({ ...settings, language: lang.code });
                        setShowLanguageDropdown(false);
                      }}
                      className={`w-full px-4 py-3 text-left hover:bg-gray-100 dark:hover:bg-gray-800 ${
                        settings.language === lang.code ? 'bg-gray-100 dark:bg-gray-800 font-semibold' : ''
                      }`}
                    >
                      {lang.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Voice Selection */}
        <div className="card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
              <Volume2 className="w-5 h-5 text-gray-900 dark:text-white" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Voice Profile
            </h3>
          </div>
          <div className="flex gap-3 mb-4">
            <button
              onClick={() => setSettings({ ...settings, voice: 'male' })}
              className={`flex-1 py-3 rounded-xl border-2 transition-colors ${
                settings.voice === 'male'
                  ? 'bg-black dark:bg-white text-white dark:text-black border-black dark:border-white'
                  : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
              }`}
            >
              Male
            </button>
            <button
              onClick={() => setSettings({ ...settings, voice: 'female' })}
              className={`flex-1 py-3 rounded-xl border-2 transition-colors ${
                settings.voice === 'female'
                  ? 'bg-black dark:bg-white text-white dark:text-black border-black dark:border-white'
                  : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
              }`}
            >
              Female
            </button>
          </div>
          
          {/* Tone Selection */}
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Tone</p>
          <div className="flex gap-3">
            <button
              onClick={() => setSettings({ ...settings, tone: 'calm' })}
              className={`flex-1 py-3 rounded-xl border-2 transition-colors ${
                settings.tone === 'calm'
                  ? 'bg-black dark:bg-white text-white dark:text-black border-black dark:border-white'
                  : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
              }`}
            >
              Calm
            </button>
            <button
              onClick={() => setSettings({ ...settings, tone: 'urgent' })}
              className={`flex-1 py-3 rounded-xl border-2 transition-colors ${
                settings.tone === 'urgent'
                  ? 'bg-black dark:bg-white text-white dark:text-black border-black dark:border-white'
                  : 'border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400'
              }`}
            >
              Urgent
            </button>
          </div>
        </div>

        {/* Custom Voice Recording */}
        <div className="card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
              <Mic className="w-5 h-5 text-gray-900 dark:text-white" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
              Custom Voice Recordings
            </h3>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Record your own voice for specific phrases. Recorded phrases will play instead of TTS.
          </p>
          
          {/* Common phrases to record */}
          {['Help me', 'I need water', 'Call doctor', 'Thank you', 'I am okay'].map(phrase => (
            <div key={phrase} className="flex items-center justify-between py-3 border-b border-gray-200 dark:border-gray-700 last:border-0">
              <span className="text-gray-900 dark:text-white">{phrase}</span>
              <div className="flex items-center gap-2">
                {recordings[phrase] ? (
                  <>
                    <button
                      onClick={() => {
                        const audio = new Audio(recordings[phrase]);
                        audio.play();
                      }}
                      className="p-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                    >
                      <Play className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteRecording(phrase)}
                      className="p-2 text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => isRecording ? stopRecording() : startRecording(phrase)}
                    className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                      isRecording && recordingPhrase === phrase
                        ? 'bg-red-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white'
                    }`}
                  >
                    {isRecording && recordingPhrase === phrase ? (
                      <span className="flex items-center gap-1">
                        <StopCircle className="w-3 h-3" /> Stop
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <Mic className="w-3 h-3" /> Record
                      </span>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Google Cloud TTS Toggle */}
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
                <Cloud className="w-5 h-5 text-gray-900 dark:text-white" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Google Cloud TTS
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Use Google Cloud for better voices (requires backend)
                </p>
              </div>
            </div>
            <button
              onClick={() => setSettings({ ...settings, useGoogleCloudTTS: !settings.useGoogleCloudTTS })}
              className={`w-14 h-8 rounded-full transition-colors ${
                settings.useGoogleCloudTTS ? 'bg-black dark:bg-white' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <div className={`w-6 h-6 bg-white dark:bg-black rounded-full shadow-md transform transition-transform ${
                settings.useGoogleCloudTTS ? 'translate-x-6' : 'translate-x-1'
              }`} />
            </button>
          </div>
        </div>

        {/* Auto Trigger Toggle */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
                <Clock className="w-5 h-5 text-gray-900 dark:text-white" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Auto Dispatch
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Automatically speak after typing
                </p>
              </div>
            </div>
            <button
              onClick={() => setSettings({ ...settings, autoDispatch: !settings.autoDispatch })}
              className={`w-14 h-8 rounded-full transition-colors ${
                settings.autoDispatch ? 'bg-black dark:bg-white' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <div className={`w-6 h-6 bg-white dark:bg-black rounded-full shadow-md transform transition-transform ${
                settings.autoDispatch ? 'translate-x-6' : 'translate-x-1'
              }`} />
            </button>
          </div>
          
          {settings.autoDispatch && (
            <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                Auto-trigger after {settings.autoTriggerTimeout} seconds of inactivity
              </p>
              <input
                type="range"
                min="10"
                max="60"
                step="5"
                value={settings.autoTriggerTimeout}
                onChange={(e) => setSettings({ ...settings, autoTriggerTimeout: parseInt(e.target.value) })}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-400">
                <span>10s</span>
                <span>60s</span>
              </div>
            </div>
          )}
        </div>

        {/* Emergency Timer */}
        <div className="card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
              <AlertTriangle className="w-5 h-5 text-gray-900 dark:text-white" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Emergency Trigger
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Alert guardian after inactivity
              </p>
            </div>
          </div>
          
          <div className="relative">
            <button
              onClick={() => setShowTimeoutDropdown(!showTimeoutDropdown)}
              className="w-full input-field flex items-center justify-between"
            >
              <span>Trigger after {settings.emergencyTimeout} seconds</span>
              <svg 
                className={`w-5 h-5 transition-transform ${showTimeoutDropdown ? 'rotate-180' : ''}`} 
                fill="none" 
                viewBox="0 0 24 24" 
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            
            {showTimeoutDropdown && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-gray-900 border-2 border-gray-200 dark:border-gray-700 rounded-2xl shadow-lg z-10">
                {timeoutOptions.map(time => (
                  <button
                    key={time}
                    onClick={() => {
                      setSettings({ ...settings, emergencyTimeout: time });
                      setShowTimeoutDropdown(false);
                    }}
                    className={`w-full px-4 py-3 text-left hover:bg-gray-100 dark:hover:bg-gray-800 ${
                      settings.emergencyTimeout === time ? 'bg-gray-100 dark:bg-gray-800 font-semibold' : ''
                    }`}
                  >
                    {time} seconds
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Notification Toggle */}
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
                <Bell className="w-5 h-5 text-gray-900 dark:text-white" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Notifications
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Enable push notifications
                </p>
              </div>
            </div>
            <button
              onClick={() => setSettings({ ...settings, autoTrigger: !settings.autoTrigger })}
              className={`w-14 h-8 rounded-full transition-colors ${
                settings.autoTrigger ? 'bg-black dark:bg-white' : 'bg-gray-300 dark:bg-gray-600'
              }`}
            >
              <div className={`w-6 h-6 bg-white dark:bg-black rounded-full shadow-md transform transition-transform ${
                settings.autoTrigger ? 'translate-x-6' : 'translate-x-1'
              }`} />
            </button>
          </div>
        </div>

      </main>
    </div>
  );
}

export default Settings;