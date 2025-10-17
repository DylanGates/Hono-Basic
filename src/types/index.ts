export interface CustomJWTPayload {
    id: string;
    exp?: number;
    iat?: number;
    nbf?: number;
    }

    export type Variables = {
    user: CustomJWTPayload;
};
