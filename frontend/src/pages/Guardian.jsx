import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ArrowLeft, 
  Link, 
  Send, 
  LogOut, 
  MessageSquare,
  User,
  AlertTriangle,
  MapPin,
  Activity,
  Clock,
  TrendingUp,
  Phone,
  Mail,
  Settings,
  Shield
} from 'lucide-react';
import { onAuthChange, signOutUser } from '../utils/firebase';

function Guardian() {
  const navigate = useNavigate();
  const [sessionId, setSessionId] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [alerts, setAlerts] = useState([]);
  const [patientLocation, setPatientLocation] = useState(null);
  const [activitySummary, setActivitySummary] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [customPhrases, setCustomPhrases] = useState([
    'Yes',
    'No',
    'Need water',
    'Need medicine',
    'Thank you',
    'I am fine',
    'Help me',
    'Call doctor'
  ]);
  
  // Emergency detection settings
  const [motionSensitivity, setMotionSensitivity] = useState(localStorage.getItem('motionSensitivity') || 'medium');
  const [motionAutoTrigger, setMotionAutoTrigger] = useState(localStorage.getItem('motionAutoTrigger') !== 'false');
  const [motionDelay, setMotionDelay] = useState(parseInt(localStorage.getItem('motionDelay')) || 5);

  // Listen for Firebase auth state changes
  useEffect(() => {
    const unsubscribe = onAuthChange((user) => {
      if (!user) {
        // User signed out, navigate to login
        navigate('/login');
      } else {
        setCurrentUser(user);
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  // Handle sign out
  const handleSignOut = async () => {
    try {
      await signOutUser();
      // Clear local storage
      localStorage.removeItem('userRole');
      localStorage.removeItem('userType');
      localStorage.removeItem('userEmail');
      localStorage.removeItem('userUid');
      navigate('/login');
    } catch (error) {
      console.error('Sign out error:', error);
    }
  };

  // Mock intelligent model - generates behavior-based analysis
  const generateActivitySummary = () => {
    const statuses = ['Stable', 'Active', 'Resting', 'Needs Attention'];
    const activities = ['Normal movement', 'Low activity', 'Frequent requests', 'Limited interaction'];
    const changes = ['Same as yesterday', 'Slight improvement', 'Slight decline', 'Much better'];
    
    const randomIndex = Math.floor(Math.random() * statuses.length);
    
    return {
      status: statuses[randomIndex],
      activity: activities[randomIndex],
      change: changes[Math.floor(Math.random() * changes.length)],
      lastUpdate: new Date().toLocaleTimeString(),
      confidence: Math.floor(Math.random() * 20) + 80 // 80-100%
    };
  };

  // Load emergency alerts from localStorage
  useEffect(() => {
    const loadAlerts = () => {
      const storedEmergencies = JSON.parse(localStorage.getItem('emergencies') || '[]');
      if (storedEmergencies.length > 0) {
        // Filter by session ID if connected
        const filtered = isConnected 
          ? storedEmergencies.filter(e => e.sessionId === sessionId)
          : storedEmergencies;
        setAlerts(filtered);
      }
    };
    
    loadAlerts();
    const interval = setInterval(loadAlerts, 5000);
    return () => clearInterval(interval);
  }, [sessionId, isConnected]);

  // Load patient messages
  useEffect(() => {
    const loadMessages = () => {
      const storedMessages = JSON.parse(localStorage.getItem('patientMessages') || '[]');
      if (isConnected && storedMessages.length > 0) {
        const filtered = storedMessages.filter(m => m.sessionId === sessionId);
        const newMessages = filtered.map(m => ({
          type: 'patient',
          text: m.message,
          timestamp: new Date(m.timestamp).toLocaleTimeString()
        }));
        setMessages(prev => [...prev, ...newMessages].slice(-50)); // Keep last 50
      }
    };
    
    if (isConnected) {
      loadMessages();
      const interval = setInterval(loadMessages, 3000);
      return () => clearInterval(interval);
    }
  }, [sessionId, isConnected]);

  // Load patient location
  useEffect(() => {
    const loadLocation = () => {
      const storedLocation = localStorage.getItem('patientLocation');
      if (storedLocation) {
        setPatientLocation(JSON.parse(storedLocation));
      }
    };
    
    loadLocation();
    const interval = setInterval(loadLocation, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleConnect = () => {
    if (sessionId.trim()) {
      setIsConnected(true);
      setMessages([{
        type: 'system',
        text: `Connected to session: ${sessionId}`,
        timestamp: new Date().toLocaleTimeString()
      }]);
      
      // Generate initial activity summary
      setActivitySummary(generateActivitySummary());
      
      // Update summary periodically (simulating real-time analysis)
      const summaryInterval = setInterval(() => {
        setActivitySummary(generateActivitySummary());
      }, 30000);
      
      return () => clearInterval(summaryInterval);
    }
  };

  const handleDisconnect = () => {
    setIsConnected(false);
    setSessionId('');
    setMessages([]);
    setAlerts([]);
    setPatientLocation(null);
    setActivitySummary(null);
  };

  const handleSendMessage = () => {
    if (inputMessage.trim()) {
      setMessages([...messages, {
        type: 'guardian',
        text: inputMessage,
        sender: guardianName || 'Guardian',
        timestamp: new Date().toLocaleTimeString()
      }]);
      setInputMessage('');
    }
  };

  // Save motion detection settings
  const handleSaveMotionSettings = () => {
    localStorage.setItem('motionSensitivity', motionSensitivity);
    localStorage.setItem('motionAutoTrigger', motionAutoTrigger.toString());
    localStorage.setItem('motionDelay', motionDelay.toString());
    
    setMessages([...messages, {
      type: 'system',
      text: 'Emergency detection settings saved',
      timestamp: new Date().toLocaleTimeString()
    }]);
  };

  const handleQuickPhrase = (phrase) => {
    setMessages([...messages, {
      type: 'guardian',
      text: `Quick phrase: ${phrase}`,
      sender: guardianName || 'Guardian',
      timestamp: new Date().toLocaleTimeString()
    }]);
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="px-6 pt-6 pb-4 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate('/role-select')}
            className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            Guardian Dashboard
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSignOut}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
              title="Sign out"
            >
              <LogOut className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-6 py-6 flex flex-col overflow-y-auto">
        {!isConnected ? (
          /* Connection Section */
          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
                  <User className="w-5 h-5 text-gray-900 dark:text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Your Name
                </h3>
              </div>
              <input
                type="text"
                placeholder="Enter your name"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="card p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
                  <Link className="w-5 h-5 text-gray-900 dark:text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Connect to Patient
                </h3>
              </div>
              <input
                type="text"
                placeholder="Enter Session ID"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value.toUpperCase())}
                className="input-field mb-4"
              />
              <button
                onClick={handleConnect}
                disabled={!sessionId.trim()}
                className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Connect
              </button>
            </div>
          </div>
        ) : (
          /* Dashboard Section */
          <div className="space-y-6">
            
            {/* Session Info */}
            <div className="card p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-black dark:bg-white rounded-full animate-pulse" />
                <div>
                  <p className="font-semibold text-gray-900 dark:text-white">
                    Connected
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Session: {sessionId}
                  </p>
                </div>
              </div>
              <button
                onClick={handleDisconnect}
                className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-colors"
              >
                <LogOut className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </button>
            </div>

            {/* Alerts Section */}
            {alerts.length > 0 && (
              <div className="card p-5 border-2 border-red-500">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-red-100 dark:bg-red-900 rounded-xl">
                    <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-red-600 dark:text-red-400">
                    Alerts ({alerts.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {alerts.slice(-3).map((alert, index) => (
                    <div key={index} className="p-3 bg-red-50 dark:bg-red-900/20 rounded-xl">
                      <p className="text-sm font-medium text-red-800 dark:text-red-300">
                        {alert.message}
                      </p>
                      <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                        {new Date(alert.timestamp).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Location Section */}
            {patientLocation && (
              <div className="card p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
                    <MapPin className="w-5 h-5 text-gray-900 dark:text-white" />
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Patient Location
                  </h3>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Latitude: {patientLocation.lat.toFixed(6)}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Longitude: {patientLocation.lng.toFixed(6)}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                      Updated: {new Date(patientLocation.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                  <a
                    href={`https://www.google.com/maps?q=${patientLocation.lat},${patientLocation.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary px-4 py-2 text-sm"
                  >
                    View Map
                  </a>
                </div>
              </div>
            )}

            {/* Activity Summary - Intelligent Model */}
            {activitySummary && (
              <div className="card p-5">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
                    <Activity className="w-5 h-5 text-gray-900 dark:text-white" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      Activity Analysis
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Behavior-based insights
                    </p>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                    <div className="flex items-center gap-2 mb-1">
                      <TrendingUp className="w-4 h-4 text-gray-500" />
                      <span className="text-xs text-gray-500 dark:text-gray-400">Status</span>
                    </div>
                    <p className={`font-semibold ${
                      activitySummary.status === 'Stable' || activitySummary.status === 'Active'
                        ? 'text-green-600 dark:text-green-400'
                        : activitySummary.status === 'Needs Attention'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-gray-900 dark:text-white'
                    }`}>
                      {activitySummary.status}
                    </p>
                  </div>
                  
                  <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                    <div className="flex items-center gap-2 mb-1">
                      <Activity className="w-4 h-4 text-gray-500" />
                      <span className="text-xs text-gray-500 dark:text-gray-400">Activity</span>
                    </div>
                    <p className="font-semibold text-gray-900 dark:text-white">
                      {activitySummary.activity}
                    </p>
                  </div>
                  
                  <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-xl col-span-2">
                    <div className="flex items-center gap-2 mb-1">
                      <Clock className="w-4 h-4 text-gray-500" />
                      <span className="text-xs text-gray-500 dark:text-gray-400">Change</span>
                    </div>
                    <p className="font-semibold text-gray-900 dark:text-white">
                      {activitySummary.change}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                      Confidence: {activitySummary.confidence}% • Updated: {activitySummary.lastUpdate}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Emergency Detection Settings */}
            <div className="card p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-xl">
                  <Shield className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Emergency Detection
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Motion-based fall detection settings
                  </p>
                </div>
              </div>
              
              <div className="space-y-4">
                {/* Sensitivity */}
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
                    Sensitivity
                  </label>
                  <div className="flex gap-2">
                    {['low', 'medium', 'high'].map((level) => (
                      <button
                        key={level}
                        onClick={() => setMotionSensitivity(level)}
                        className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium capitalize transition-colors ${
                          motionSensitivity === level
                            ? 'bg-black dark:bg-white text-white dark:text-black'
                            : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'
                        }`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Low = less sensitive, High = more sensitive to falls
                  </p>
                </div>
                
                {/* Auto Trigger */}
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      Auto-trigger emergency
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Automatically send alert without confirmation
                    </p>
                  </div>
                  <button
                    onClick={() => setMotionAutoTrigger(!motionAutoTrigger)}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      motionAutoTrigger ? 'bg-black dark:bg-white' : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  >
                    <div className={`w-5 h-5 bg-white dark:bg-black rounded-full shadow transform transition-transform ${
                      motionAutoTrigger ? 'translate-x-6' : 'translate-x-0.5'
                    }`} />
                  </button>
                </div>
                
                {/* Delay */}
                <div>
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 block">
                    Delay before auto-alert: {motionDelay} seconds
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="30"
                    value={motionDelay}
                    onChange={(e) => setMotionDelay(parseInt(e.target.value))}
                    className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer"
                  />
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Wait time before sending automatic alert (0 = instant)
                  </p>
                </div>
                
                {/* Save Button */}
                <button
                  onClick={handleSaveMotionSettings}
                  className="w-full py-2 px-4 bg-black dark:bg-white text-white dark:text-black font-medium rounded-xl hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors"
                >
                  Save Settings
                </button>
              </div>
            </div>

            {/* Quick Phrases */}
            <div className="card p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl">
                  <MessageSquare className="w-5 h-5 text-gray-900 dark:text-white" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Quick Phrases
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {customPhrases.map((phrase, index) => (
                  <button
                    key={index}
                    onClick={() => handleQuickPhrase(phrase)}
                    className="p-3 text-sm border-2 border-gray-200 dark:border-gray-700 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-left"
                  >
                    {phrase}
                  </button>
                ))}
              </div>
            </div>

            {/* Messages Section */}
            <div className="card p-5">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                Messages
              </h3>
              
              {/* Messages Container */}
              <div className="space-y-3 mb-4 max-h-[200px] overflow-y-auto">
                {messages.map((msg, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-xl ${
                      msg.type === 'system'
                        ? 'bg-gray-100 dark:bg-gray-800 text-center text-sm text-gray-500 dark:text-gray-400'
                        : msg.type === 'guardian'
                        ? 'bg-gray-900 dark:bg-white ml-8'
                        : 'bg-gray-100 dark:bg-gray-800 mr-8'
                    }`}
                  >
                    {msg.type !== 'system' && (
                      <p className="text-xs font-medium mb-1 text-gray-500 dark:text-gray-400">
                        {msg.sender}
                      </p>
                    )}
                    <p className={
                      msg.type === 'guardian' 
                        ? 'text-white dark:text-black' 
                        : 'text-gray-900 dark:text-white'
                    }>
                      {msg.text}
                    </p>
                    {msg.timestamp && (
                      <p className="text-xs mt-1 text-gray-400 dark:text-gray-500">
                        {msg.timestamp}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Input Area */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Type a message..."
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  className="input-field flex-1"
                />
                <button
                  onClick={handleSendMessage}
                  disabled={!inputMessage.trim()}
                  className="btn-primary px-4 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>

          </div>
        )}
      </main>
    </div>
  );
}

export default Guardian;
