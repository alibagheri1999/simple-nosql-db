import { IsString, IsNotEmpty, MinLength, MaxLength, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateCollectionDto {
  @IsString({ message: 'Collection name must be a string' })
  @IsNotEmpty({ message: 'Collection name is required' })
  @MinLength(1, { message: 'Collection name must be at least 1 character long' })
  @MaxLength(50, { message: 'Collection name must not exceed 50 characters' })
  @Matches(/^[a-zA-Z][a-zA-Z0-9_-]*$/, { 
    message: 'Collection name must start with a letter and contain only letters, numbers, hyphens, and underscores' 
  })
  @Transform(({ value }) => value?.trim())
  name: string;
}

export class CollectionParamDto {
  @IsString({ message: 'Collection name must be a string' })
  @IsNotEmpty({ message: 'Collection name is required' })
  @MinLength(1, { message: 'Collection name must be at least 1 character long' })
  @MaxLength(50, { message: 'Collection name must not exceed 50 characters' })
  @Matches(/^[a-zA-Z][a-zA-Z0-9_-]*$/, { 
    message: 'Collection name must start with a letter and contain only letters, numbers, hyphens, and underscores' 
  })
  @Transform(({ value }) => value?.trim())
  collection: string;
}
