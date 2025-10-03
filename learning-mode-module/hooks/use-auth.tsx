"use client"

import { useState, useEffect, createContext, useContext, type ReactNode } from "react"
import { type User, authService } from "@/lib/auth"

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  register: (name: string, email: string, password: string, role?: 'STUDENT' | 'INSTRUCTOR') => Promise<{ success: boolean; error?: string }>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const initializeAuth = async () => {
      // First check if we have a stored user
      const storedUser = authService.getUser()
      if (storedUser) {
        setUser(storedUser)
        setIsLoading(false)
        return
      }

      // If no stored user, try to get current user from server
      try {
        const result = await authService.getCurrentUser()
        if (result.success && result.user) {
          setUser(result.user)
        }
      } catch (error) {
        console.error('Failed to get current user:', error)
      } finally {
        setIsLoading(false)
      }
    }

    initializeAuth()
  }, [])

  const login = async (email: string, password: string) => {
    setIsLoading(true)
    const result = await authService.login(email, password)
    if (result.success && result.user) {
      setUser(result.user)
    }
    setIsLoading(false)
    return { success: result.success, error: result.error }
  }

  const register = async (
    name: string, 
    email: string, 
    password: string, 
    role: 'STUDENT' | 'INSTRUCTOR' = 'STUDENT',
    institutionId?: string,
    departmentId?: string,
    studentId?: string,
    employeeId?: string,
    phone?: string,
    dateOfBirth?: Date,
    gender?: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY'
  ) => {
    setIsLoading(true)
    const result = await authService.register(
      name, 
      email, 
      password, 
      role, 
      institutionId, 
      departmentId, 
      studentId, 
      employeeId, 
      phone, 
      dateOfBirth, 
      gender
    )
    if (result.success && result.user) {
      setUser(result.user)
    }
    setIsLoading(false)
    return { success: result.success, error: result.error }
  }

  const logout = async () => {
    setIsLoading(true)
    await authService.logout()
    setUser(null)
    setIsLoading(false)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
