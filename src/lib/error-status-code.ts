import { HttpStatus } from "@nestjs/common";

export const getStatusCode = (error: any) => {
    return error?.message?.includes('Not found') ? HttpStatus.NOT_FOUND : HttpStatus.BAD_REQUEST;
}