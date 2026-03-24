import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { 
  signInWithGoogle, 
  signInWithEmail, 
  signUpWithEmail,
  onAuthChange,
  auth 
} from '../utils/firebase';

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedRole, setSelectedRole] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);

  // Get role from navigation state if passed
  useEffect(() => {
    if (location.state?.role) {
      setSelectedRole(location.state.role);
    }
  }, [location.state]);

  // Listen for auth state changes
  useEffect(() => {
    const unsubscribe = onAuthChange((user) => {
      if (user) {
        // User is signed in, navigate to appropriate page
        const role = localStorage.getItem('userRole');
        if (role === 'patient') {
          navigate('/patient', { replace: true });
        } else {
          navigate('/guardian', { replace: true });
        }
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  const handleGoogleLogin = async (role) => {
    setIsLoading(true);
    setError('');
    
    try {
      localStorage.setItem('userRole', role);
      const result = await signInWithGoogle(role);
      
      if (result.success) {
        // Store user info
        localStorage.setItem('userType', 'google');
        localStorage.setItem('userEmail', result.user.email);
        localStorage.setItem('userUid', result.user.uid);
        
        if (role === 'patient') {
          const sessionId = localStorage.getItem('sessionId') || Math.random().toString(36).substring(2, 10).toUpperCase();
          localStorage.setItem('sessionId', sessionId);
        }
        // Navigation will be handled by onAuthChange listener
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to sign in with Google');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password');
      return;
    }
    
    setIsLoading(true);
    setError('');
    
    try {
      const result = await signInWithEmail(email, password, selectedRole);
      
      if (result.success) {
        localStorage.setItem('userRole', selectedRole);
        localStorage.setItem('userType', 'email');
        localStorage.setItem('userEmail', email);
        localStorage.setItem('userUid', result.user.uid);
        
        if (selectedRole === 'patient') {
          const sessionId = localStorage.getItem('sessionId') || Math.random().toString(36).substring(2, 10).toUpperCase();
          localStorage.setItem('sessionId', sessionId);
        }
        // Navigation will be handled by onAuthChange listener
      } else {
        // If login fails, try sign up
        if (err.code === 'auth/user-not-found') {
          setIsSignUp(true);
          setError('Account not found. Would you like to sign up?');
        } else {
          setError(result.error);
        }
      }
    } catch (err) {
      setError('Failed to sign in with email');
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailSignup = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password');
      return;
    }
    
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    
    setIsLoading(true);
    setError('');
    
    try {
      const displayName = email.split('@')[0];
      const result = await signUpWithEmail(email, password, selectedRole, displayName);
      
      if (result.success) {
        localStorage.setItem('userRole', selectedRole);
        localStorage.setItem('userType', 'email');
        localStorage.setItem('userEmail', email);
        localStorage.setItem('userUid', result.user.uid);
        
        if (selectedRole === 'patient') {
          const sessionId = Math.random().toString(36).substring(2, 10).toUpperCase();
          localStorage.setItem('sessionId', sessionId);
        }
        // Navigation will be handled by onAuthChange listener
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to create account');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePhoneLogin = () => {
    // Phone authentication requires additional setup in Firebase Console
    // For now, show a message
    setError('Phone authentication is not configured. Please use Google or Email login.');
  };

  if (!selectedRole) {
    return (
      <div className="min-h-screen flex flex-col">
        {/* Header */}
        <header className="px-6 pt-8 pb-6">
          <button
            onClick={() => navigate('/role-select')}
            className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            <span className="text-base font-medium">Back</span>
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-6 pb-8">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-8">
            Select Role to Continue
          </h2>

          <div className="space-y-4">
            {/* Patient Button */}
            <button
              onClick={() => setSelectedRole('patient')}
              className="card card-hover w-full p-6 text-left group"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Patient
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Sign in as patient
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-gray-400 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>

            {/* Guardian Button */}
            <button
              onClick={() => setSelectedRole('guardian')}
              className="card card-hover w-full p-6 text-left group"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Guardian
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Sign in as guardian
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-gray-400 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="px-6 pt-8 pb-6">
        <button
          onClick={() => {
            setSelectedRole(null);
            setError('');
            setIsSignUp(false);
          }}
          className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="text-base font-medium">Back</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-6 pb-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center mb-2">
          Sign In as {selectedRole === 'patient' ? 'Patient' : 'Guardian'}
        </h2>
        <p className="text-center text-gray-500 dark:text-gray-400 mb-8">
          Choose your preferred login method
        </p>

        {/* Error Message */}
        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-2 text-red-600 dark:text-red-400">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span className="text-sm">{error}</span>
          </div>
        )}

        {/* Login Options */}
        <div className="space-y-4">
          {/* Google Login */}
          <button
            onClick={() => handleGoogleLogin(selectedRole)}
            disabled={isLoading}
            className="card w-full p-4 flex items-center justify-center gap-3 hover:bg-gray-50 dark:hover:bg-gray-900 transition-colors disabled:opacity-50"
          >
            {isLoading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <svg className="w-6 h-6" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
            )}
            <span className="font-medium text-gray-900 dark:text-white">
              {isLoading ? 'Signing in...' : 'Continue with Google'}
            </span>
          </button>

          {/* Email Login */}
          <div className="card p-4">
            <div className="flex items-center gap-2 mb-4">
              <Mail className="w-5 h-5 text-gray-900 dark:text-white" />
              <span className="font-medium text-gray-900 dark:text-white">
                {isSignUp ? 'Sign Up with Email' : 'Continue with Email'}
              </span>
            </div>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError('');
              }}
              className="input-field mb-3"
            />
            <input
              type="password"
              placeholder={isSignUp ? 'Create password (min 6 chars)' : 'Enter your password'}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError('');
              }}
              className="input-field mb-3"
            />
            <button
              onClick={isSignUp ? handleEmailSignup : handleEmailLogin}
              disabled={isLoading || !email.trim() || !password.trim()}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isSignUp ? 'Creating account...' : 'Signing in...'}
                </>
              ) : (
                isSignUp ? 'Sign Up' : 'Sign In'
              )}
            </button>
            {!isSignUp && (
              <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-3">
                Don't have an account?{' '}
                <button 
                  onClick={() => setIsSignUp(true)} 
                  className="text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Sign up
                </button>
              </p>
            )}
            {isSignUp && (
              <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-3">
                Already have an account?{' '}
                <button 
                  onClick={() => {
                    setIsSignUp(false);
                    setError('');
                  }} 
                  className="text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Sign in
                </button>
              </p>
            )}
          </div>

          {/* Phone Login (Disabled) */}
          <div className="card p-4 opacity-60">
            <div className="flex items-center gap-2 mb-4">
              <Phone className="w-5 h-5 text-gray-900 dark:text-white" />
              <span className="font-medium text-gray-900 dark:text-white">Continue with Phone</span>
            </div>
            <input
              type="tel"
              placeholder="Phone authentication coming soon"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input-field mb-3"
              disabled
            />
            <button
              onClick={handlePhoneLogin}
              disabled={true}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Coming Soon
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default Login;