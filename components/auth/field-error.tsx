type FieldErrorProps = {
    id: string;
    errors?: string[];
};

export function FieldError({
    id,
    errors,
}: FieldErrorProps) {
    if (!errors?.length) {
        return null;
    }

    return (
        <div
            id={id}
            role="alert"
            className="space-y-1"
        >
            {errors.map((error, index) => (
                <p
                    key={`${error}-${index}`}
                    className="text-xs text-destructive"
                >
                    {error}
                </p>
            ))}
        </div>
    );
}