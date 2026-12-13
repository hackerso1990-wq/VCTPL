import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { User, LoginCredentials } from '../types';
import { authApi } from '../api/client';

export type UserRoleType =
  | 'platform_admin'
  | 'university_admin'
  | 'instructor'
  | 'student'
  | 'guest';

export function getHomePathForRole(role: UserRoleType): string {
  switch (role) {
    case 'platform_admin':
      return '/admin-portal';
    case 'university_admin':
      return '/university/students';
    case 'instructor':
      return '/instructor';
    case 'student':
      return '/student/dashboard';
    default:
      return '/login';
  }
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  primaryRole: UserRoleType;
  homePath: string;
  hasRole: (role: string) => boolean;
  hasPermission: (perm: string) => boolean;
  login: (credentials: LoginCredentials) => Promise<User | null>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function resolvePrimaryRole(user: User | null): UserRoleType {
  if (!user) return 'guest';

  const roleCodes = (user.roles || []).map((r) => r.code.toLowerCase());
  const memberships = user.memberships || [];

  // 1. مدير المنصة (Platform Admin)
  if (
    roleCodes.includes('platform_admin') ||
    roleCodes.includes('admin') ||
    roleCodes.includes('system_admin') ||
    user.is_superuser
  ) {
    return 'platform_admin';
  }

  // 2. مسؤول الجامعة (University Admin)
  if (
    roleCodes.includes('university_admin') ||
    memberships.some((m) => m.membership_type === 'university_admin')
  ) {
    return 'university_admin';
  }

  // 3. عضو هيئة التدريس (Instructor)
  if (
    roleCodes.includes('instructor') ||
    user.instructor_profile ||
    memberships.some((m) => m.membership_type === 'instructor')
  ) {
    return 'instructor';
  }

  // 4. الطالب (Student)
  if (
    roleCodes.includes('student') ||
    user.student_profile ||
    memberships.some((m) => m.membership_type === 'student')
  ) {
    return 'student';
  }

  // 5. Fallback لـ is_staff بدون ملف طالب/مدرس
  if (user.is_staff) {
    return 'platform_admin';
  }

  return 'student';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchCurrentUser = async () => {
    try {
      setLoading(true);
      const res = await authApi.me();
      if (res && res.user) {
        setUser(res.user);
      } else {
        setUser(null);
      }
    } catch (err) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCurrentUser();
  }, []);

  const login = async (credentials: LoginCredentials): Promise<User | null> => {
    const res = await authApi.login(credentials);
    if (res && res.user) {
      setUser(res.user);
      return res.user;
    } else {
      await fetchCurrentUser();
      return null;
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  };

  const refreshUser = async () => {
    await fetchCurrentUser();
  };

  const primaryRole = useMemo<UserRoleType>(() => resolvePrimaryRole(user), [user]);
  const homePath = useMemo<string>(() => getHomePathForRole(primaryRole), [primaryRole]);

  const hasRole = (role: string): boolean => {
    if (!user) return false;
    if (user.is_staff) return true;
    return user.roles.some((r) => r.code.toLowerCase() === role.toLowerCase());
  };

  const hasPermission = (perm: string): boolean => {
    if (!user) return false;
    if (user.is_staff) return true;
    return user.permissions.includes(perm);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        primaryRole,
        homePath,
        hasRole,
        hasPermission,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
