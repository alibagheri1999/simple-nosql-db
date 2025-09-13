import { IsString, IsNotEmpty, IsOptional, IsInt, Min, Max, IsObject, Matches, MaxLength, MinLength } from 'class-validator';
import { Type, Transform } from 'class-transformer';

export class RecordIdDto {
    @IsString({ message: 'Collection name must be a string' })
    @IsNotEmpty({ message: 'Collection name is required' })
    @MinLength(1, { message: 'Collection name must be at least 1 character long' })
    @MaxLength(50, { message: 'Collection name must not exceed 50 characters' })
    @Matches(/^[a-zA-Z][a-zA-Z0-9_-]*$/, {
        message: 'Collection name must start with a letter and contain only letters, numbers, hyphens, and underscores'
    })
    @Transform(({ value }) => value?.trim())
    collection: string;
    @IsString({ message: 'Record ID must be a string' })
    @IsNotEmpty({ message: 'Record ID is required' })
    @Transform(({ value }) => value?.trim())
    id: string;
}

export class PaginationQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt({ message: 'Limit must be an integer' })
    @Min(1, { message: 'Limit must be at least 1' })
    @Max(1000, { message: 'Limit must not exceed 1000' })
    limit?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt({ message: 'Skip must be an integer' })
    @Min(0, { message: 'Skip must be at least 0' })
    skip?: number;
}

export class MutatationRecordDto {
    @IsObject({ message: 'Body must be a valid object' })
    @IsNotEmpty({ message: 'Body cannot be empty' })
    body: any;
}

export class BinaryUploadDto {
    @IsString({ message: 'File ID must be a string' })
    @IsNotEmpty({ message: 'File ID is required' })
    @Transform(({ value }) => value?.trim())
    id: string;
}
