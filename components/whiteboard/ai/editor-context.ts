"use client";

import { createContext, type Dispatch, type SetStateAction } from "react";
import type { Editor } from "tldraw";

export const RegisterAssistantEditor = createContext<Dispatch<SetStateAction<Editor | null>> | null>(null);
