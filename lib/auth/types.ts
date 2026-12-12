export type AuthActionState = {
    status: "idle" | "success" | "error";

    message?: string;

    fieldErrors?: {
        email?: string[];
        password?: string[];
        confirmPassword?: string[];
    };
};

export const initialAuthState: AuthActionState = {
    status: "idle",
};