import { Controller, Post, Get, Body, Param, Query, Delete, Put, UploadedFile, UseInterceptors, HttpException, HttpStatus, UsePipes } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DatabaseService } from './database/database.service';
import { getStatusCode } from './lib/error-status-code';
import {
  CreateCollectionDto,
  CollectionParamDto,
  PaginationQueryDto,
  MutatationRecordDto,
  RecordIdDto
} from './dto';
import * as fs from 'fs';

@Controller()
export class AppController {
  constructor(private readonly db: DatabaseService) { }

  @Post('collections/:name')
  createCollection(@Param() params: CreateCollectionDto) {
    const created = this.db.createCollection(params.name);
    if (!created) {
      throw new HttpException(`Already exists: collection '${params.name}'`, HttpStatus.CONFLICT);
    }
    return { message: `Collection '${params.name}' created` };
  }

  @Post(':collection')
  async insert(
    @Param() params: CollectionParamDto,
    @Body() body: MutatationRecordDto,
  ) {
    try {
      return await this.db.insertRecord(params.collection, body.body);
    } catch (error) {
      throw new HttpException(error.message, getStatusCode(error));
    }
  }

  @Post(':collection/binary')
  @UseInterceptors(FileInterceptor('file'))
  async insertBinary(
    @Param() collectionParam: CollectionParamDto,
    @UploadedFile() file: Express.Multer.File
  ) {
    try {
      if (!file) {
        throw new HttpException('File is required', HttpStatus.NOT_FOUND);
      }
      return await this.db.insertRecord(collectionParam.collection, file.buffer);
    } catch (error) {
      throw new HttpException(error.message, getStatusCode(error));
    }
  }

  @Get(':collection/:id')
  async getOne(@Param() params: RecordIdDto) {
    try {
      const result = await this.db.getRecord(params.collection, params.id);
      if (result === null) {
        throw new HttpException(`Not found: record '${params.id}' in collection '${params.collection}'`, HttpStatus.NOT_FOUND);
      }
      return result;
    } catch (error) {
      throw new HttpException(error.message, getStatusCode(error));
    }
  }

  @Get(':collection')
  async getMany(
    @Param() collectionParam: CollectionParamDto,
    @Query() paginationQuery: PaginationQueryDto
  ) {
    try {
      const limit = paginationQuery.limit || 10;
      const skip = paginationQuery.skip || 0;
      
      const [records, totalCount] = await Promise.all([
        this.db.getRecords(collectionParam.collection, limit, skip),
        Promise.resolve(this.db.getRecordCount(collectionParam.collection))
      ]);
      
      return {
        data: records,
        pagination: {
          total: totalCount,
          limit,
          skip,
          hasMore: skip + limit < totalCount
        }
      };
    } catch (error) {
      throw new HttpException(error.message, getStatusCode(error));
    }
  }

  @Put(':collection/:id')
  async update(
    @Param() params: RecordIdDto,
    @Body() body: MutatationRecordDto,
  ) {
    try {
      return { updated: await this.db.updateRecord(params.collection, params.id, body.body) };
    } catch (error) {
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Delete(':collection/:id')
  delete(@Param() params: RecordIdDto) {
    try {
      return { deleted: this.db.deleteRecord(params.collection, params.id) };
    } catch (error) {
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  @Post(':collection/compact')
  compact(@Param() collectionParam: CollectionParamDto) {
    try {
      this.db.compactCollection(collectionParam.collection);
      return { message: `Collection '${collectionParam.collection}' compacted` };
    } catch (error) {
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }
}
