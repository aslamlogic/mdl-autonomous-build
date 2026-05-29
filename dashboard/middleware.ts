import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';

export default withAuth(
  function middleware() {
    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token }: any) => !!token,
    },
  }
);

export const config = {
  matcher: [
    '/',
    '/projects/:path*',
    '/dashboard/:path*',
    '/spec-upload/:path*',
    '/fault-inspection/:path*',
    '/deploy/:path*',
    '/api/projects/:path*',
    '/api/builds/:path*',
    '/api/factory/:path*',
  ],
};
