// Mirrors personalearn-server's responses (app/schemas/user.py and auth.py).

export type UserRole = 'admin' | 'student' | 'parent' | 'teacher';
export type SignupRole = Exclude<UserRole, 'admin'>;

export interface User {
  _id: string;
  name: string;
  email: { value: string; verified: boolean };
  role: UserRole;
  curriculaCreated: number;
  curriculaEnrolled: number;
  classCode?: string | null;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: 'bearer';
  // access token lifetime in seconds
  expiresIn: number;
  user: User;
}
