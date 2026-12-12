import { Suspense } from "react";
import type { ReactNode } from "react";
import { io } from "next/cache";

import { requireUser } from "@/lib/auth/session";
import { WorkspaceShell } from "@/components/dashboard/workspace-shell";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";

async function AuthenticatedWorkspace({
    children,
}: {
    children: ReactNode;
}) {
    await io();

    const user = await requireUser();

    return (
        <WorkspaceShell
            email={user.email ?? "Unknown user"}
        >
            {children}
        </WorkspaceShell>
    );
}

export default function WorkspaceLayout({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <Suspense
            fallback={
                <div className="mx-auto max-w-7xl p-8">
                    <DashboardSkeleton />
                </div>
            }
        >
            <AuthenticatedWorkspace>
                {children}
            </AuthenticatedWorkspace>
        </Suspense>
    );
}