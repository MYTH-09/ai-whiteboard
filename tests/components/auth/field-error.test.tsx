// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { FieldError } from "@/components/auth/field-error";

describe("FieldError", () => {
    it("renders nothing when errors are undefined", () => {
        const { container } = render(
            <FieldError id="email-error" />,
        );

        expect(container).toBeEmptyDOMElement();
    });

    it("renders nothing when errors are empty", () => {
        const { container } = render(
            <FieldError
                id="email-error"
                errors={[]}
            />,
        );

        expect(container).toBeEmptyDOMElement();
    });

    it("displays a validation error", () => {
        render(
            <FieldError
                id="email-error"
                errors={["Invalid email address"]}
            />,
        );

        expect(
            screen.getByText("Invalid email address"),
        ).toBeInTheDocument();
    });

    it("displays multiple validation errors", () => {
        render(
            <FieldError
                id="password-error"
                errors={[
                    "Password is too short",
                    "Password is required",
                ]}
            />,
        );

        expect(
            screen.getByText("Password is too short"),
        ).toBeInTheDocument();

        expect(
            screen.getByText("Password is required"),
        ).toBeInTheDocument();
    });

    it("provides an accessible error container", () => {
        render(
            <FieldError
                id="email-error"
                errors={["Invalid email address"]}
            />,
        );

        expect(
            screen.getByRole("alert"),
        ).toHaveAttribute("id", "email-error");
    });
});