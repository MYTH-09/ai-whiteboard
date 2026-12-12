// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { PasswordInput } from "@/components/auth/password-input";

describe("PasswordInput", () => {
    it("hides the password by default", () => {
        render(
            <PasswordInput aria-label="Password" />,
        );

        expect(
            screen.getByLabelText("Password", {
                exact: true,
            }),
        ).toHaveAttribute("type", "password");
    });

    it("toggles password visibility", async () => {
        const user = userEvent.setup();

        render(
            <PasswordInput aria-label="Password" />,
        );

        const input = screen.getByLabelText(
            "Password",
            { exact: true },
        );

        await user.type(input, "ExamplePassword123");

        await user.click(
            screen.getByRole("button", {
                name: "Show password",
            }),
        );

        expect(input).toHaveAttribute("type", "text");

        expect(input).toHaveValue("ExamplePassword123");

        await user.click(
            screen.getByRole("button", {
                name: "Hide password",
            }),
        );

        expect(input).toHaveAttribute("type", "password");
    });

    it("disables both input and visibility button", () => {
        render(
            <PasswordInput
                aria-label="Password"
                disabled
            />,
        );

        expect(
            screen.getByLabelText("Password", {
                exact: true,
            }),
        ).toBeDisabled();

        expect(
            screen.getByRole("button", {
                name: "Show password",
            }),
        ).toBeDisabled();
    });

    it("does not use a submit button for visibility", () => {
        render(
            <PasswordInput aria-label="Password" />,
        );

        expect(
            screen.getByRole("button", {
                name: "Show password",
            }),
        ).toHaveAttribute("type", "button");
    });

    it("forwards input properties", () => {
        render(
            <PasswordInput
                aria-label="Password"
                name="password"
                minLength={8}
                required
                autoComplete="new-password"
            />,
        );

        const input = screen.getByLabelText(
            "Password",
            { exact: true },
        );

        expect(input).toHaveAttribute("name", "password");

        expect(input).toHaveAttribute("minlength", "8");

        expect(input).toHaveAttribute(
            "autocomplete",
            "new-password",
        );

        expect(input).toBeRequired();
    });
});