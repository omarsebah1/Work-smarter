import React, { useState, useMemo, Component, ErrorInfo, ReactNode } from 'react';
import { 
  LayoutDashboard, 
  Briefcase, 
  Users, 
  CheckSquare, 
  FileText, 
  Settings, 
  Plus, 
  Search, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  DollarSign,
  LogOut,
  Menu,
  X,
  ArrowRight,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  Cell 
} from 'recharts';
import { cn } from './lib/utils';
import { 
  Project, 
  Client, 
  Task, 
  Invoice, 
  UserProfile
} from './types';
import { auth, googleProvider, db } from './firebase';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup,
  sendPasswordResetEmail,
  signOut, 
  updateProfile,
  User as FirebaseUser
} from 'firebase/auth';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  getDoc,
  setDoc,
  Timestamp,
  getDocFromServer
} from 'firebase/firestore';

// --- Firestore Error Handling ---

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Error Boundary ---

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState;
  public props: ErrorBoundaryProps;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
    this.props = props;
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let message = "Something went wrong.";
      try {
        const errObj = JSON.parse(this.state.error?.message || "{}");
        if (errObj.error) message = `Database Error: ${errObj.error}`;
      } catch (e) {
        message = this.state.error?.message || message;
      }

      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
          <Card className="max-w-md w-full text-center">
            <h2 className="text-2xl font-bold text-red-500 mb-4">Oops!</h2>
            <p className="text-text-secondary mb-6">{message}</p>
            <Button onClick={() => window.location.reload()}>Reload Application</Button>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

// --- Mock Data ---
const INITIAL_PROJECTS: Project[] = [];

const INITIAL_CLIENTS: Client[] = [];

const INITIAL_TASKS: Task[] = [];

const INITIAL_INVOICES: Invoice[] = [];

const INITIAL_PROFILE: UserProfile = {
  name: '',
  email: '',
  avatar: ''
};

// --- Components ---

const Card = ({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("bg-card border border-border rounded-xl p-6 shadow-sm", className)} {...props}>
    {children}
  </div>
);

const Button = ({ 
  children, 
  variant = 'primary', 
  className, 
  ...props 
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) => {
  const variants = {
    primary: "bg-primary text-background hover:bg-primary/90",
    secondary: "bg-slate-800 text-text-primary hover:bg-slate-700 border border-border",
    ghost: "bg-transparent text-text-secondary hover:text-text-primary hover:bg-slate-800/50",
    danger: "bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20"
  };

  return (
    <button 
      className={cn(
        "px-4 py-2 rounded-lg font-medium transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

const Modal = ({ isOpen, onClose, title, children }: { isOpen: boolean; onClose: () => void; title: string; children: React.ReactNode }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-card border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl"
      >
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold text-text-primary">{title}</h3>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary">
            <Plus className="rotate-45 w-6 h-6" />
          </button>
        </div>
        {children}
      </motion.div>
    </div>
  );
};

// --- Auth Components ---

const AuthBackground = () => (
  <div className="fixed inset-0 -z-10 overflow-hidden bg-background">
    <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/10 blur-[120px]" />
    <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-600/10 blur-[120px]" />
    <div className="absolute top-[30%] left-[40%] w-[30%] h-[30%] rounded-full bg-indigo-900/10 blur-[100px]" />
  </div>
);

const LandingPage = ({ onLogin, onSignup }: { onLogin: () => void; onSignup: () => void }) => (
  <div className="min-h-screen bg-background text-text-primary flex flex-col relative overflow-hidden">
    <AuthBackground />
    
    {/* Navigation */}
    <nav className="h-20 border-b border-border flex items-center justify-between px-8 max-w-7xl mx-auto w-full z-10">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center shadow-lg shadow-primary/20">
          <Briefcase className="text-background w-6 h-6" />
        </div>
        <h1 className="text-xl font-black tracking-tighter uppercase">Work Smarter</h1>
      </div>
      <div className="flex items-center gap-4">
        <Button variant="ghost" onClick={onLogin}>Login</Button>
        <Button onClick={onSignup}>Sign Up</Button>
      </div>
    </nav>

    {/* Hero Section */}
    <main className="flex-1 flex flex-col items-center justify-center px-4 text-center z-10">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="max-w-3xl"
      >
        <span className="inline-block px-4 py-1.5 rounded-full bg-primary/10 text-primary text-sm font-bold mb-6 border border-primary/20">
          The All-in-One Freelance Toolkit
        </span>
        <h2 className="text-5xl md:text-7xl font-black tracking-tighter mb-6 leading-tight">
          Work Smarter, <br />
          <span className="text-primary">Not Harder.</span>
        </h2>
        <p className="text-xl text-text-secondary mb-10 max-w-xl mx-auto leading-relaxed">
          Manage your projects, clients, tasks, and invoices in one beautiful, streamlined dashboard designed for modern freelancers.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button onClick={onSignup} className="px-8 py-4 text-lg w-full sm:w-auto">
            Get Started Free <ArrowRight size={20} />
          </Button>
          <Button variant="secondary" onClick={onLogin} className="px-8 py-4 text-lg w-full sm:w-auto">
            Sign In
          </Button>
        </div>
      </motion.div>

      {/* Feature Preview */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.2 }}
        className="mt-20 w-full max-w-5xl px-4"
      >
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-primary to-blue-600 rounded-2xl blur opacity-25 group-hover:opacity-40 transition duration-1000 group-hover:duration-200"></div>
          <div className="relative bg-card border border-border rounded-2xl overflow-hidden shadow-2xl">
            <div className="h-8 bg-slate-800 flex items-center px-4 gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-red-500/50"></div>
              <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/50"></div>
              <div className="w-2.5 h-2.5 rounded-full bg-green-500/50"></div>
            </div>
            <div className="p-4 bg-slate-900/50">
              <div className="grid grid-cols-3 gap-4">
                <div className="h-32 bg-slate-800/50 rounded-xl animate-pulse"></div>
                <div className="h-32 bg-slate-800/50 rounded-xl animate-pulse"></div>
                <div className="h-32 bg-slate-800/50 rounded-xl animate-pulse"></div>
                <div className="col-span-2 h-48 bg-slate-800/50 rounded-xl animate-pulse"></div>
                <div className="h-48 bg-slate-800/50 rounded-xl animate-pulse"></div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </main>

    {/* Footer */}
    <footer className="py-10 border-t border-border text-center text-text-secondary text-sm z-10">
      <p>© 2026 Omar Sebah. All rights reserved.</p>
    </footer>
  </div>
);

const LoginPage = ({ onBack, onSuccess, onSignup }: { onBack: () => void; onSuccess: (user: UserProfile) => void; onSignup: () => void }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handlePasswordReset = async () => {
    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      setError('Enter your email address first.');
      setSuccessMessage(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      await sendPasswordResetEmail(auth, normalizedEmail);
      setSuccessMessage('Password reset instructions have been sent to your email.');
    } catch (err: any) {
      setError(err.message || 'Unable to send a password reset email.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;
      onSuccess({
        name: firebaseUser.displayName || email.split('@')[0],
        email: firebaseUser.email || email,
        avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${email}/200/200`
      });
    } catch (err: any) {
      console.error("Login error:", err);
      setError(err.message || "Failed to sign in. Please check your credentials.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const firebaseUser = result.user;
      onSuccess({
        name: firebaseUser.displayName || 'User',
        email: firebaseUser.email || '',
        avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.email}/200/200`
      });
    } catch (err: any) {
      console.error("Google Sign-In error:", err);
      setError(err.message || "Failed to sign in with Google.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-text-primary flex items-center justify-center p-4 relative overflow-hidden">
      <AuthBackground />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <button onClick={onBack} className="flex items-center gap-2 text-text-secondary hover:text-text-primary mb-8 transition-colors">
            <Plus className="rotate-45" size={20} /> Back to Home
          </button>
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center mx-auto mb-4 shadow-xl shadow-primary/20">
            <Briefcase className="text-background w-8 h-8" />
          </div>
          <h2 className="text-3xl font-black tracking-tighter uppercase">Welcome Back</h2>
          <p className="text-text-secondary mt-2">Enter your credentials to access your dashboard</p>
        </div>

        <Card className="shadow-2xl border-border/50">
          <div className="space-y-6">
            <Button 
              variant="secondary" 
              className="w-full py-3 flex items-center justify-center gap-3 bg-white text-slate-900 hover:bg-slate-100 border-none"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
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
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Continue with Google
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-text-secondary">Or continue with email</span>
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              {error && (
                <div role="alert" className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-500 text-sm">
                  {error}
                </div>
              )}
              {successMessage && (
                <div role="status" className="p-3 bg-green-500/10 border border-green-500/20 rounded-lg text-green-400 text-sm">
                  {successMessage}
                </div>
              )}
              <div className="space-y-2">
                <label className="text-sm font-medium text-text-secondary flex items-center gap-2">
                  <Mail size={14} /> Email Address
                </label>
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full bg-slate-800/50 border border-border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-sm font-medium text-text-secondary flex items-center gap-2">
                    <Lock size={14} /> Password
                  </label>
                  <button type="button" onClick={handlePasswordReset} disabled={isLoading} className="text-xs text-primary hover:underline disabled:opacity-50">Forgot Password?</button>
                </div>
                <div className="relative">
                  <input 
                    type={showPassword ? "text" : "password"} 
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-800/50 border border-border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
              <Button type="submit" className="w-full py-3 text-lg" disabled={isLoading}>
                {isLoading ? "Signing in..." : "Sign In"}
              </Button>
            </form>
          </div>
        </Card>
        <p className="text-center mt-6 text-text-secondary">
          Don't have an account? <button onClick={onSignup} className="text-primary font-bold hover:underline">Sign Up</button>
        </p>
      </motion.div>
    </div>
  );
};

const SignupPage = ({ onBack, onSuccess, onLogin }: { onBack: () => void; onSuccess: (user: UserProfile) => void; onLogin: () => void }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; general?: string }>({});

  const validate = () => {
    const newErrors: { email?: string; password?: string } = {};
    if (!email.includes('@')) newErrors.email = 'Invalid email address';
    if (password.length < 8) newErrors.password = 'Password must be at least 8 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    
    setIsLoading(true);
    setErrors({});
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const firebaseUser = userCredential.user;
      
      // Update profile with name
      await updateProfile(firebaseUser, {
        displayName: name,
        photoURL: `https://picsum.photos/seed/${email}/200/200`
      });

      onSuccess({
        name: name,
        email: email,
        avatar: `https://picsum.photos/seed/${email}/200/200`
      });
    } catch (err: any) {
      console.error("Signup error:", err);
      setErrors({ general: err.message || "Failed to create account. Please try again." });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setErrors({});
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const firebaseUser = result.user;
      onSuccess({
        name: firebaseUser.displayName || 'User',
        email: firebaseUser.email || '',
        avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.email}/200/200`
      });
    } catch (err: any) {
      console.error("Google Sign-In error:", err);
      setErrors({ general: err.message || "Failed to sign in with Google." });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-text-primary flex items-center justify-center p-4 relative overflow-hidden">
      <AuthBackground />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <button onClick={onBack} className="flex items-center gap-2 text-text-secondary hover:text-text-primary mb-8 transition-colors">
            <Plus className="rotate-45" size={20} /> Back to Home
          </button>
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center mx-auto mb-4 shadow-xl shadow-primary/20">
            <Briefcase className="text-background w-8 h-8" />
          </div>
          <h2 className="text-3xl font-black tracking-tighter uppercase">Create Account</h2>
          <p className="text-text-secondary mt-2">Join thousands of freelancers working smarter</p>
        </div>

        <Card className="shadow-2xl border-border/50">
          <div className="space-y-6">
            <Button 
              variant="secondary" 
              className="w-full py-3 flex items-center justify-center gap-3 bg-white text-slate-900 hover:bg-slate-100 border-none"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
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
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Continue with Google
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-2 text-text-secondary">Or continue with email</span>
              </div>
            </div>

            <form onSubmit={handleSignup} className="space-y-5">
              {errors.general && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-500 text-sm">
                  {errors.general}
                </div>
              )}
              <div className="space-y-2">
                <label className="text-sm font-medium text-text-secondary flex items-center gap-2">
                  <User size={14} /> Full Name
                </label>
                <input 
                  type="text" 
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="w-full bg-slate-800/50 border border-border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-text-secondary flex items-center gap-2">
                  <Mail size={14} /> Email Address
                </label>
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className={cn(
                    "w-full bg-slate-800/50 border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 transition-all",
                    errors.email ? "border-red-500 focus:ring-red-500/50" : "border-border focus:ring-primary/50"
                  )}
                />
                {errors.email && <p className="text-xs text-red-500">{errors.email}</p>}
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-text-secondary flex items-center gap-2">
                  <Lock size={14} /> Password
                </label>
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={cn(
                    "w-full bg-slate-800/50 border rounded-xl px-4 py-3 focus:outline-none focus:ring-2 transition-all",
                    errors.password ? "border-red-500 focus:ring-red-500/50" : "border-border focus:ring-primary/50"
                  )}
                />
                {errors.password && <p className="text-xs text-red-500">{errors.password}</p>}
                <p className="text-[10px] text-text-secondary">Use at least 8 characters.</p>
              </div>
              <Button type="submit" className="w-full py-3 text-lg" disabled={isLoading}>
                {isLoading ? "Creating Account..." : "Create Account"}
              </Button>
            </form>
          </div>
        </Card>
        <p className="text-center mt-6 text-text-secondary">
          Already have an account? <button onClick={onLogin} className="text-primary font-bold hover:underline">Sign In</button>
        </p>
      </motion.div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [view, setView] = useState<'landing' | 'login' | 'signup' | 'dashboard'>('landing');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>(INITIAL_PROJECTS);
  const [clients, setClients] = useState<Client[]>(INITIAL_CLIENTS);
  const [tasks, setTasks] = useState<Task[]>(INITIAL_TASKS);
  const [invoices, setInvoices] = useState<Invoice[]>(INITIAL_INVOICES);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  // Trigger ErrorBoundary for async errors
  if (asyncError) throw asyncError;
  const [profile, setProfile] = useState<UserProfile>(INITIAL_PROFILE);
  const [isInitialAuthCheckDone, setIsInitialAuthCheckDone] = useState(false);

  // Firebase Auth Listener
  React.useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration. ");
        }
      }
    }
    testConnection();

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        const userData: UserProfile = {
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
          email: firebaseUser.email || '',
          avatar: firebaseUser.photoURL || `https://picsum.photos/seed/${firebaseUser.email}/200/200`
        };
        setUser(userData);
        setProfile(userData);
        setView('dashboard');

        // Ensure user document exists in Firestore
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        try {
          const userDoc = await getDoc(userDocRef);
          if (!userDoc.exists()) {
            await setDoc(userDocRef, {
              uid: firebaseUser.uid,
              name: userData.name,
              email: userData.email,
              avatar: userData.avatar,
              role: 'user',
              createdAt: serverTimestamp()
            });
          }
        } catch (err) {
          console.error("Error syncing user profile to Firestore:", err);
        }
      } else {
        setUser(null);
        if (view === 'dashboard') setView('landing');
      }
      setIsInitialAuthCheckDone(true);
    });

    return () => unsubscribe();
  }, []);

  // Firestore Real-time Listeners
  React.useEffect(() => {
    if (!user || !auth.currentUser) return;

    const uid = auth.currentUser.uid;
    console.log("Setting up Firestore listeners for UID:", uid);

    const projectsQuery = query(collection(db, 'projects'), where('userId', '==', uid));
    const projectsUnsubscribe = onSnapshot(projectsQuery, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Project));
      setProjects(data);
    }, (error) => {
      const errInfo = {
        error: error.message,
        operationType: OperationType.LIST,
        path: 'projects',
        authInfo: { userId: auth.currentUser?.uid }
      };
      setAsyncError(new Error(JSON.stringify(errInfo)));
    });

    const clientsQuery = query(collection(db, 'clients'), where('userId', '==', uid));
    const clientsUnsubscribe = onSnapshot(clientsQuery, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client));
      setClients(data);
    }, (error) => {
      const errInfo = {
        error: error.message,
        operationType: OperationType.LIST,
        path: 'clients',
        authInfo: { userId: auth.currentUser?.uid }
      };
      setAsyncError(new Error(JSON.stringify(errInfo)));
    });

    const tasksQuery = query(collection(db, 'tasks'), where('userId', '==', uid));
    const tasksUnsubscribe = onSnapshot(tasksQuery, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
      setTasks(data);
    }, (error) => {
      const errInfo = {
        error: error.message,
        operationType: OperationType.LIST,
        path: 'tasks',
        authInfo: { userId: auth.currentUser?.uid }
      };
      setAsyncError(new Error(JSON.stringify(errInfo)));
    });

    const invoicesQuery = query(collection(db, 'invoices'), where('userId', '==', uid));
    const invoicesUnsubscribe = onSnapshot(invoicesQuery, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Invoice));
      setInvoices(data);
    }, (error) => {
      const errInfo = {
        error: error.message,
        operationType: OperationType.LIST,
        path: 'invoices',
        authInfo: { userId: auth.currentUser?.uid }
      };
      setAsyncError(new Error(JSON.stringify(errInfo)));
    });

    return () => {
      projectsUnsubscribe();
      clientsUnsubscribe();
      tasksUnsubscribe();
      invoicesUnsubscribe();
    };
  }, [user]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setView('landing');
      setActiveTab('dashboard');
    } catch (err) {
      console.error("Logout error:", err);
    }
  };

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<'project' | 'client' | 'task' | 'invoice' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveMessage, setProfileSaveMessage] = useState('');

  // Stats
  const stats = useMemo(() => ({
    totalProjects: projects.length,
    activeProjects: projects.filter(p => p.status === 'Active').length,
    totalClients: clients.length,
    pendingTasks: tasks.filter(t => t.status === 'To Do').length,
    totalRevenue: invoices.filter(i => i.status === 'Paid').reduce((acc, inv) => acc + inv.amount, 0),
    pendingInvoices: invoices.filter(i => i.status === 'Unpaid').length
  }), [projects, clients, tasks, invoices]);

  const chartData = [
    { name: 'Active', value: stats.activeProjects },
    { name: 'Completed', value: stats.totalProjects - stats.activeProjects },
    { name: 'Pending Tasks', value: stats.pendingTasks },
  ];

  const handleAdd = (type: 'project' | 'client' | 'task' | 'invoice') => {
    setModalType(type);
    setIsModalOpen(true);
  };

  const saveProfile = async () => {
    const currentUser = auth.currentUser;
    const displayName = profile.name.trim();
    if (!currentUser || !displayName) {
      setProfileSaveMessage('A display name is required.');
      return;
    }

    setIsSavingProfile(true);
    setProfileSaveMessage('');
    try {
      await updateProfile(currentUser, { displayName });
      await updateDoc(doc(db, 'users', currentUser.uid), { name: displayName });
      const updatedProfile = { ...profile, name: displayName };
      setProfile(updatedProfile);
      setUser(updatedProfile);
      setProfileSaveMessage('Profile updated successfully.');
    } catch (err) {
      console.error('Profile update error:', err);
      setProfileSaveMessage('Unable to save your profile. Please try again.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const deleteItem = async (type: string, id: string) => {
    if (!auth.currentUser) return;
    const confirmed = window.confirm(`Delete this ${type}? This action cannot be undone.`);
    if (!confirmed) return;
    const path = type === 'project' ? 'projects' : type === 'client' ? 'clients' : type === 'task' ? 'tasks' : 'invoices';
    try {
      await deleteDoc(doc(db, path, id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${path}/${id}`);
    }
  };

  const toggleTask = async (id: string) => {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    try {
      await updateDoc(doc(db, 'tasks', id), {
        status: task.status === 'Done' ? 'To Do' : 'Done'
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `tasks/${id}`);
    }
  };

  const toggleProjectStatus = async (id: string) => {
    const project = projects.find(item => item.id === id);
    if (!project) return;
    try {
      await updateDoc(doc(db, 'projects', id), {
        status: project.status === 'Active' ? 'Completed' : 'Active'
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `projects/${id}`);
    }
  };

  const toggleInvoiceStatus = async (id: string) => {
    const invoice = invoices.find(item => item.id === id);
    if (!invoice) return;
    try {
      await updateDoc(doc(db, 'invoices', id), {
        status: invoice.status === 'Paid' ? 'Unpaid' : 'Paid'
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invoices/${id}`);
    }
  };

  const renderDashboard = () => (
    <div className="space-y-8">
      {/* Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="flex flex-col gap-2 border-l-4 border-l-primary">
          <span className="text-text-secondary text-sm font-medium uppercase tracking-wider">Total Projects</span>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold">{stats.totalProjects}</span>
            <Briefcase className="text-primary w-6 h-6 opacity-50" />
          </div>
        </Card>
        <Card className="flex flex-col gap-2 border-l-4 border-l-primary">
          <span className="text-text-secondary text-sm font-medium uppercase tracking-wider">Total Clients</span>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold">{stats.totalClients}</span>
            <Users className="text-primary w-6 h-6 opacity-50" />
          </div>
        </Card>
        <Card className="flex flex-col gap-2 border-l-4 border-l-primary">
          <span className="text-text-secondary text-sm font-medium uppercase tracking-wider">Pending Tasks</span>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold">{stats.pendingTasks}</span>
            <CheckSquare className="text-primary w-6 h-6 opacity-50" />
          </div>
        </Card>
        <Card className="flex flex-col gap-2 border-l-4 border-l-primary">
          <span className="text-text-secondary text-sm font-medium uppercase tracking-wider">Total Revenue</span>
          <div className="flex items-end justify-between">
            <span className="text-3xl font-bold">${stats.totalRevenue.toLocaleString()}</span>
            <DollarSign className="text-primary w-6 h-6 opacity-50" />
          </div>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-4">
        <Button onClick={() => handleAdd('project')}><Plus size={18} /> Add Project</Button>
        <Button variant="secondary" onClick={() => handleAdd('client')}><Plus size={18} /> Add Client</Button>
        <Button variant="secondary" onClick={() => handleAdd('task')}><Plus size={18} /> Add Task</Button>
        <Button variant="secondary" onClick={() => handleAdd('invoice')}><Plus size={18} /> Create Invoice</Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Chart */}
        <Card className="lg:col-span-2">
          <h3 className="text-lg font-bold mb-6">Overview Analytics</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0F172A', border: '1px solid #1E293B', borderRadius: '8px' }}
                  itemStyle={{ color: '#22D3EE' }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={index === 0 ? '#22D3EE' : index === 1 ? '#38BDF8' : '#818CF8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Recent Activity */}
        <Card>
          <h3 className="text-lg font-bold mb-6">Recent Activity</h3>
          <div className="space-y-6">
            {projects.slice(0, 2).map(p => (
              <div key={p.id} className="flex items-start gap-4">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Briefcase className="text-primary w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-medium">New project: {p.name}</p>
                  <p className="text-xs text-text-secondary">{p.status} • Deadline: {p.deadline}</p>
                </div>
              </div>
            ))}
            {tasks.slice(0, 2).map(t => (
              <div key={t.id} className="flex items-start gap-4">
                <div className="p-2 bg-indigo-500/10 rounded-lg">
                  <CheckSquare className="text-indigo-400 w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-medium">Task: {t.title}</p>
                  <p className="text-xs text-text-secondary">{t.status} • Due: {t.dueDate}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );

  const renderProjects = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Projects</h2>
        <Button onClick={() => handleAdd('project')}><Plus size={18} /> New Project</Button>
      </div>
      <Card className="overflow-hidden p-0">
        <table className="w-full text-left">
          <thead className="bg-slate-800/50 border-b border-border">
            <tr>
              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-text-secondary">Project Name</th>
              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-text-secondary">Status</th>
              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-text-secondary">Deadline</th>
              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-text-secondary text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {projects.filter(p => p.name.toLowerCase().includes(searchTerm.trim().toLowerCase())).map(p => (
              <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                <td className="px-6 py-4 font-medium">{p.name}</td>
                <td className="px-6 py-4">
                  <span className={cn(
                    "px-2 py-1 rounded-full text-xs font-medium",
                    p.status === 'Active' ? "bg-primary/10 text-primary" : "bg-green-500/10 text-green-500"
                  )}>
                    {p.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-text-secondary text-sm">{p.deadline}</td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => toggleProjectStatus(p.id)}
                      aria-label={`${p.status === 'Active' ? 'Mark' : 'Reopen'} project ${p.name}`}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                    >
                      {p.status === 'Active' ? 'Complete' : 'Reopen'}
                    </button>
                    <button 
                      onClick={() => deleteItem('project', p.id)}
                      aria-label={`Delete project ${p.name}`}
                      className="p-2 hover:bg-red-500/10 rounded-lg text-text-secondary hover:text-red-500 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );

  const renderClients = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Clients</h2>
        <Button onClick={() => handleAdd('client')}><Plus size={18} /> New Client</Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {clients.filter(c => `${c.name} ${c.email}`.toLowerCase().includes(searchTerm.trim().toLowerCase())).map(c => (
          <Card key={c.id} className="group relative">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-xl">
                {c.name.charAt(0)}
              </div>
              <div>
                <h4 className="font-bold text-lg">{c.name}</h4>
                <p className="text-text-secondary text-sm">{c.email}</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-4 border-t border-border opacity-0 group-hover:opacity-100 transition-opacity">
              <Button variant="danger" className="p-2 h-auto" onClick={() => deleteItem('client', c.id)} aria-label={`Delete client ${c.name}`}><Trash2 size={16} /></Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );

  const renderTasks = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Tasks</h2>
        <Button onClick={() => handleAdd('task')}><Plus size={18} /> New Task</Button>
      </div>
      <Card className="space-y-2">
        {tasks.filter(t => t.title.toLowerCase().includes(searchTerm.trim().toLowerCase())).map(t => (
          <div 
            key={t.id} 
            className="flex items-center justify-between p-4 hover:bg-slate-800/50 rounded-xl transition-all group"
          >
            <div className="flex items-center gap-4">
              <button 
                onClick={() => toggleTask(t.id)}
                aria-label={`${t.status === 'Done' ? 'Reopen' : 'Complete'} task ${t.title}`}
                className={cn(
                  "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all",
                  t.status === 'Done' ? "bg-primary border-primary text-background" : "border-border hover:border-primary"
                )}
              >
                {t.status === 'Done' && <CheckCircle2 size={14} />}
              </button>
              <div>
                <p className={cn("font-medium", t.status === 'Done' && "line-through text-text-secondary")}>
                  {t.title}
                </p>
                <div className="flex items-center gap-2 text-xs text-text-secondary mt-1">
                  <Clock size={12} />
                  <span>Due: {t.dueDate}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={() => deleteItem('task', t.id)} aria-label={`Delete task ${t.title}`} className="p-2 hover:bg-red-500/10 rounded-lg text-red-500"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );

  const renderInvoices = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">Invoices</h2>
        <Button onClick={() => handleAdd('invoice')}><Plus size={18} /> Create Invoice</Button>
      </div>
      <Card className="overflow-hidden p-0">
        <table className="w-full text-left">
          <thead className="bg-slate-800/50 border-b border-border">
            <tr>
              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-text-secondary">Invoice</th>
              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-text-secondary">Amount</th>
              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-text-secondary">Status</th>
              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-text-secondary">Date</th>
              <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wider text-text-secondary text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {invoices.filter(inv => inv.title.toLowerCase().includes(searchTerm.trim().toLowerCase())).map(inv => (
              <tr key={inv.id} className="hover:bg-slate-800/30 transition-colors">
                <td className="px-6 py-4 font-medium">{inv.title}</td>
                <td className="px-6 py-4 font-bold text-primary">${inv.amount.toLocaleString()}</td>
                <td className="px-6 py-4">
                  <span className={cn(
                    "px-2 py-1 rounded-full text-xs font-medium",
                    inv.status === 'Paid' ? "bg-green-500/10 text-green-500" : "bg-yellow-500/10 text-yellow-500"
                  )}>
                    {inv.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-text-secondary text-sm">{inv.date}</td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button
                      onClick={() => toggleInvoiceStatus(inv.id)}
                      aria-label={`${inv.status === 'Paid' ? 'Mark unpaid' : 'Mark paid'} invoice ${inv.title}`}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                    >
                      {inv.status === 'Paid' ? 'Mark unpaid' : 'Mark paid'}
                    </button>
                    <button onClick={() => deleteItem('invoice', inv.id)} aria-label={`Delete invoice ${inv.title}`} className="p-2 hover:bg-red-500/10 rounded-lg text-text-secondary hover:text-red-500">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );

  const renderSettings = () => (
    <div className="max-w-2xl space-y-8">
      <h2 className="text-2xl font-bold">Profile Settings</h2>
      <Card className="space-y-6">
        <div className="flex items-center gap-6">
          <img src={profile.avatar} alt="Avatar" className="w-24 h-24 rounded-2xl object-cover border-2 border-primary/20" />
          <div>
            <p className="font-semibold">{profile.name}</p>
            <p className="text-sm text-text-secondary">Your account profile</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-text-secondary">Display Name</label>
            <input 
              type="text" 
              value={profile.name}
              onChange={(e) => setProfile({...profile, name: e.target.value})}
              className="w-full bg-slate-800 border border-border rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-text-secondary">Email Address</label>
            <p className="w-full bg-slate-800/50 border border-border rounded-lg px-4 py-2 text-text-secondary">{profile.email}</p>
          </div>
        </div>
        <div className="pt-4 space-y-3">
          <Button className="w-full md:w-auto" onClick={saveProfile} disabled={isSavingProfile}>
            {isSavingProfile ? 'Saving...' : 'Save Changes'}
          </Button>
          {profileSaveMessage && <p role="status" className="text-sm text-text-secondary">{profileSaveMessage}</p>}
        </div>
      </Card>
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return renderDashboard();
      case 'projects': return renderProjects();
      case 'clients': return renderClients();
      case 'tasks': return renderTasks();
      case 'invoices': return renderInvoices();
      case 'settings': return renderSettings();
      default: return renderDashboard();
    }
  };

  if (!isInitialAuthCheckDone) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (view === 'landing') return <LandingPage onLogin={() => setView('login')} onSignup={() => setView('signup')} />;
  if (view === 'login') return <LoginPage onBack={() => setView('landing')} onSignup={() => setView('signup')} onSuccess={(u) => { setUser(u); setView('dashboard'); }} />;
  if (view === 'signup') return <SignupPage onBack={() => setView('landing')} onLogin={() => setView('login')} onSuccess={(u) => { setUser(u); setView('dashboard'); }} />;

  // Protected View Check
  if (!user && view === 'dashboard') {
    setView('landing');
    return null;
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background flex text-text-primary font-sans">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 bg-background/80 backdrop-blur-sm z-[60] lg:hidden"
            />
            <motion.aside 
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              className="fixed left-0 top-0 bottom-0 w-72 bg-card border-r border-border z-[70] lg:hidden flex flex-col"
            >
              <div className="p-6 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center">
                    <Briefcase className="text-background w-6 h-6" />
                  </div>
                  <h1 className="text-xl font-black tracking-tighter uppercase">Work Smarter</h1>
                </div>
                <button onClick={() => setIsMobileMenuOpen(false)} className="text-text-secondary">
                  <X size={24} />
                </button>
              </div>
              <nav className="flex-1 px-4 py-4 space-y-2">
                {[
                  { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
                  { id: 'projects', icon: Briefcase, label: 'Projects' },
                  { id: 'clients', icon: Users, label: 'Clients' },
                  { id: 'tasks', icon: CheckSquare, label: 'Tasks' },
                  { id: 'invoices', icon: FileText, label: 'Invoices' },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => { setActiveTab(item.id); setIsMobileMenuOpen(false); }}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
                      activeTab === item.id 
                        ? "bg-primary/10 text-primary font-bold" 
                        : "text-text-secondary hover:bg-slate-800"
                    )}
                  >
                    <item.icon size={20} />
                    {item.label}
                  </button>
                ))}
              </nav>
              <div className="p-4 border-t border-border">
                <button 
                  onClick={() => { setActiveTab('settings'); setIsMobileMenuOpen(false); }}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
                    activeTab === 'settings' ? "bg-primary/10 text-primary" : "text-text-secondary hover:bg-slate-800"
                  )}
                >
                  <Settings size={20} />
                  Settings
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className="w-64 border-r border-border hidden lg:flex flex-col sticky top-0 h-screen">
        <div className="p-6 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-blue-600 flex items-center justify-center shadow-lg shadow-primary/20">
            <Briefcase className="text-background w-6 h-6" />
          </div>
          <h1 className="text-xl font-black tracking-tighter uppercase">Work Smarter</h1>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-2">
          {[
            { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
            { id: 'projects', icon: Briefcase, label: 'Projects' },
            { id: 'clients', icon: Users, label: 'Clients' },
            { id: 'tasks', icon: CheckSquare, label: 'Tasks' },
            { id: 'invoices', icon: FileText, label: 'Invoices' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
                activeTab === item.id 
                  ? "bg-primary/10 text-primary font-bold" 
                  : "text-text-secondary hover:bg-slate-800 hover:text-text-primary"
              )}
            >
              <item.icon size={20} className={cn(activeTab === item.id ? "text-primary" : "text-text-secondary group-hover:text-text-primary")} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-border">
          <button 
            onClick={() => setActiveTab('settings')}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
              activeTab === 'settings' ? "bg-primary/10 text-primary" : "text-text-secondary hover:bg-slate-800"
            )}
          >
            <Settings size={20} />
            Settings
          </button>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-500 hover:bg-red-500/10 transition-all mt-2"
          >
            <LogOut size={20} />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="h-20 border-b border-border flex items-center justify-between px-8 sticky top-0 bg-background/80 backdrop-blur-md z-40">
          <div className="flex items-center gap-4 flex-1">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 text-text-secondary hover:text-text-primary"
            >
              <Menu size={24} />
            </button>
            {activeTab !== 'dashboard' && activeTab !== 'settings' && <div className="relative w-full max-w-md hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary w-4 h-4" />
              <input 
                type="search" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search the current section..." 
                aria-label="Search the current section"
                className="w-full bg-slate-800/50 border border-border rounded-xl pl-10 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              />
            </div>}
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3 pl-6 border-l border-border">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold">{profile.name}</p>
                <p className="text-xs text-text-secondary">Freelancer</p>
              </div>
              <img src={profile.avatar} alt="Profile" className="w-10 h-10 rounded-xl border border-border" />
            </div>
          </div>
        </header>

        {/* Viewport */}
        <div className="p-8 max-w-7xl mx-auto w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Modals */}
      <AnimatePresence>
        {isModalOpen && (
          <Modal 
            isOpen={isModalOpen} 
            onClose={() => setIsModalOpen(false)} 
            title={`Add New ${modalType?.charAt(0).toUpperCase()}${modalType?.slice(1)}`}
          >
            <form className="space-y-4" onSubmit={async (e) => { 
              e.preventDefault(); 
              if (!auth.currentUser || isSubmitting) return;
              const formData = new FormData(e.currentTarget);
              const uid = auth.currentUser.uid;
              
              setIsSubmitting(true);
              try {
                if (modalType === 'project') {
                  await addDoc(collection(db, 'projects'), {
                    userId: uid,
                    name: formData.get('name') as string,
                    status: 'Active',
                    deadline: formData.get('deadline') as string,
                    createdAt: serverTimestamp()
                  });
                } else if (modalType === 'client') {
                  await addDoc(collection(db, 'clients'), {
                    userId: uid,
                    name: formData.get('name') as string,
                    email: formData.get('email') as string,
                    createdAt: serverTimestamp()
                  });
                } else if (modalType === 'task') {
                  await addDoc(collection(db, 'tasks'), {
                    userId: uid,
                    title: formData.get('title') as string,
                    status: 'To Do',
                    dueDate: formData.get('dueDate') as string,
                    createdAt: serverTimestamp()
                  });
                } else if (modalType === 'invoice') {
                  await addDoc(collection(db, 'invoices'), {
                    userId: uid,
                    title: formData.get('title') as string,
                    amount: Number(formData.get('amount')),
                    status: 'Unpaid',
                    date: new Date().toISOString().split('T')[0],
                    createdAt: serverTimestamp()
                  });
                }
                setIsModalOpen(false);
              } catch (err) {
                handleFirestoreError(err, OperationType.CREATE, modalType + 's');
              } finally {
                setIsSubmitting(false);
              }
            }}>
              {modalType === 'project' && (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">Project Name</label>
                    <input name="name" type="text" placeholder="e.g. Brand Design" className="w-full bg-slate-800 border border-border rounded-lg px-4 py-2" required />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">Deadline</label>
                    <input name="deadline" type="date" className="w-full bg-slate-800 border border-border rounded-lg px-4 py-2" required />
                  </div>
                </>
              )}
              {modalType === 'client' && (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">Client Name</label>
                    <input name="name" type="text" placeholder="e.g. Acme Corp" className="w-full bg-slate-800 border border-border rounded-lg px-4 py-2" required />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">Email</label>
                    <input name="email" type="email" placeholder="client@example.com" className="w-full bg-slate-800 border border-border rounded-lg px-4 py-2" required />
                  </div>
                </>
              )}
              {modalType === 'task' && (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">Task Title</label>
                    <input name="title" type="text" placeholder="e.g. Fix CSS bugs" className="w-full bg-slate-800 border border-border rounded-lg px-4 py-2" required />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">Due Date</label>
                    <input name="dueDate" type="date" className="w-full bg-slate-800 border border-border rounded-lg px-4 py-2" required />
                  </div>
                </>
              )}
              {modalType === 'invoice' && (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">Invoice Title</label>
                    <input name="title" type="text" placeholder="e.g. Final Payment" className="w-full bg-slate-800 border border-border rounded-lg px-4 py-2" required />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-text-secondary">Amount ($)</label>
                    <input name="amount" type="number" min="0" step="0.01" placeholder="1000" className="w-full bg-slate-800 border border-border rounded-lg px-4 py-2" required />
                  </div>
                </>
              )}
              <div className="pt-4 flex gap-3">
                <Button type="button" variant="secondary" className="flex-1" onClick={() => setIsModalOpen(false)} disabled={isSubmitting}>Cancel</Button>
                <Button type="submit" className="flex-1" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating...' : 'Create'}
                </Button>
              </div>
            </form>
          </Modal>
        )}
      </AnimatePresence>
    </div>
    </ErrorBoundary>
  );
}
