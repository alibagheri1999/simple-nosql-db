# Simple NoSQL Database - Complete Project Documentation

## Table of Contents
1. [Project Overview](#project-overview)
2. [Design Patterns](#design-patterns)
3. [Database Architecture](#database-architecture)
4. [API Documentation](#api-documentation)
5. [Performance Characteristics](#performance-characteristics)
6. [Pros and Cons](#pros-and-cons)
7. [Architecture Overview](#architecture-overview)
8. [Installation and Setup](#installation-and-setup)
9. [Configuration](#configuration)
10. [Testing](#testing)

---

## Project Overview

**Simple NoSQL Database** is a lightweight, file-based NoSQL database system built with NestJS framework. It provides a RESTful API for managing collections of documents with support for multiple storage formats (JSON, YAML, Binary) and implements a log-structured storage approach optimized for heavy write operations.

### Key Features
- **Collection-based data organization** - Data is organized into named collections
- **Document storage with unique IDs** - Each record gets a UUID for identification
- **Multiple storage formats** - Supports JSON, YAML, and Binary serialization
- **Version history tracking** - Maintains complete history of document changes
- **Soft deletion** - Records are marked as deleted rather than physically removed
- **Pagination support** - Built-in pagination for large datasets
- **File-based persistence** - Data stored in filesystem with index management
- **RESTful API** - Complete CRUD operations via HTTP endpoints

### Technology Stack
- **Backend Framework**: NestJS (Node.js)
- **Language**: TypeScript
- **Validation**: class-validator and class-transformer
- **Serialization**: JSON, YAML (js-yaml), Binary
- **Testing**: Jest with E2E and Unit tests
- **Storage**: File system based with custom indexing

---

## Design Patterns

### 1. Strategy Pattern
The project implements the Strategy pattern for storage serialization. This allows the system to support multiple data formats (JSON, YAML, Binary) without changing the core database logic.

**Implementation**: 
- `StorageStrategy` interface defines the contract
- Concrete implementations: `JsonStorage`, `YamlStorage`, `BinaryStorage`
- `StorageService` acts as the context that selects the appropriate strategy

**Benefits**:
- Easy to add new storage formats
- Clean separation of concerns
- Runtime strategy selection based on configuration

### 2. Factory Pattern
The `StorageService` acts as a factory that creates and manages storage strategy instances based on configuration.

**Implementation**:
- Centralized strategy creation
- Configuration-driven strategy selection
- Dependency injection for strategy instances

### 3. Repository Pattern
The `DatabaseService` acts as a repository that abstracts data access operations from the business logic.

**Implementation**:
- Encapsulates data access logic
- Provides a clean interface for CRUD operations
- Separates data access from presentation layer

### 4. Service Layer Pattern
The application is organized into service layers that handle specific responsibilities.

**Services**:
- `DatabaseService`: Core database operations
- `IndexManager`: Index file management
- `StorageService`: Storage strategy management

### 5. DTO Pattern
Data Transfer Objects are used for request/response validation and type safety.

**DTOs**:
- `CreateCollectionDto`: Collection creation validation
- `CollectionParamDto`: Collection parameter validation
- `RecordIdDto`: Record identification validation
- `PaginationQueryDto`: Pagination parameter validation
- `MutatationRecordDto`: Record modification validation

---

## Database Architecture

### Log-Structured Storage
The database uses a log-structured approach where all writes are appended to a log file. This design is optimized for write-heavy workloads.

**Core Components**:

1. **Log Files** (`{collection}.log`)
   - Contains all record data in append-only format
   - Each record is serialized and appended
   - Supports multiple versions of the same record
   - Never modified, only appended to

2. **Index Files** (`{collection}.index.json`)
   - Maps record IDs to their positions in the log file
   - Tracks multiple versions per record
   - Maintains insertion order
   - Supports soft deletion flags

3. **Storage Strategies**
   - JSON: Human-readable format with newline delimiters
   - YAML: Human-readable format with YAML serialization
   - Binary: Optimized for binary data storage

### Data Flow

1. **Insert Operation**:
   - Generate UUID for new record
   - Serialize record data using selected strategy
   - Append to log file
   - Update index with position and metadata

2. **Read Operation**:
   - Look up record ID in index
   - Get file position and length
   - Read data from log file at specified position
   - Deserialize using appropriate strategy

3. **Update Operation**:
   - Serialize new record data
   - Append to log file (new version)
   - Update index with new position
   - Previous version remains in log

4. **Delete Operation**:
   - Mark record as deleted in index
   - No physical removal from log file
   - Soft deletion preserves history

### Index Structure
```json
{
  "order": ["id1", "id2", "id3"],
  "offsets": {
    "id1": [
      {
        "pos": 0,
        "len": 150,
        "type": "json",
        "deleted": false
      }
    ]
  }
}
```

---

## API Documentation

### Collection Management

#### Create Collection
- **Endpoint**: `POST /collections/{name}`
- **Purpose**: Creates a new collection
- **Validation**: Collection name must be alphanumeric with hyphens/underscores
- **Response**: Success message or conflict error

#### Collection Operations
- **Base Path**: `/{collection}`
- **Purpose**: All record operations within a collection

### Record Operations

#### Insert Record
- **Endpoint**: `POST /{collection}`
- **Purpose**: Insert a new record
- **Body**: `{ "body": { ...recordData } }`
- **Response**: `{ "id": "uuid" }`

#### Insert Binary Record
- **Endpoint**: `POST /{collection}/binary`
- **Purpose**: Insert binary data
- **Method**: Multipart form upload
- **Field**: `file`
- **Response**: `{ "id": "uuid" }`

#### Get Single Record
- **Endpoint**: `GET /{collection}/{id}`
- **Purpose**: Retrieve a specific record
- **Response**: Record data or 404 if not found

#### Get Multiple Records
- **Endpoint**: `GET /{collection}`
- **Purpose**: Retrieve multiple records with pagination
- **Query Parameters**:
  - `limit`: Number of records (1-1000, default: 10)
  - `skip`: Number of records to skip (default: 0)
- **Response**: 
  ```json
  {
    "data": [...records],
    "pagination": {
      "total": 100,
      "limit": 10,
      "skip": 0,
      "hasMore": true
    }
  }
  ```

#### Update Record
- **Endpoint**: `PUT /{collection}/{id}`
- **Purpose**: Update an existing record
- **Body**: `{ "body": { ...newRecordData } }`
- **Response**: `{ "updated": true }`

#### Delete Record
- **Endpoint**: `DELETE /{collection}/{id}`
- **Purpose**: Soft delete a record
- **Response**: `{ "deleted": true }`

#### Compact Collection
- **Endpoint**: `POST /{collection}/compact`
- **Purpose**: Remove deleted records and optimize storage
- **Response**: `{ "message": "Collection compacted" }`

---

## Performance Characteristics

### Time Complexity Analysis

#### Write Operations (O(1))
- **Insert**: O(1) - Append to log file
- **Update**: O(1) - Append new version to log file
- **Delete**: O(1) - Mark as deleted in index

#### Read Operations (O(n))
- **Get Single Record**: O(1) - Direct index lookup
- **Get Multiple Records**: O(n) - Where n is the number of records to retrieve
- **Get All Records**: O(n) - Where n is total number of records

#### Index Operations
- **Index Lookup**: O(1) - Hash table lookup
- **Index Update**: O(1) - Append to index arrays
- **Index Scan**: O(n) - Linear scan through index

### Space Complexity
- **Log Files**: O(n) - Where n is total data size
- **Index Files**: O(n) - Where n is number of records
- **Memory Usage**: O(1) - Constant memory per operation

### Why O(n) for Reads
The O(n) complexity for read operations comes from:
1. **Pagination**: Must scan through index to find records
2. **Soft Deletion**: Must check deletion status for each record
3. **Version History**: Must find the latest non-deleted version
4. **No Secondary Indexes**: No B-tree or hash indexes for fast lookups

---

## Pros and Cons

### Advantages

#### Write Performance
- **Excellent write throughput** - Append-only operations are very fast
- **No write locks** - Concurrent writes don't block each other
- **Sequential I/O** - Optimal for SSD storage
- **Crash recovery** - Data is never lost due to append-only nature

#### Simplicity
- **Easy to understand** - Simple file-based storage
- **No external dependencies** - No database server required
- **Easy deployment** - Just files and application
- **Debugging friendly** - Human-readable log files

#### Data Integrity
- **Complete history** - All changes are preserved
- **Atomic operations** - Each write is atomic
- **Crash safety** - Data survives application crashes
- **Audit trail** - Complete change history available

#### Flexibility
- **Multiple formats** - JSON, YAML, Binary support
- **Schema-less** - No predefined data structure
- **Easy backup** - Just copy files
- **Portable** - Works across different systems

### Disadvantages

#### Read Performance
- **O(n) complexity** - Linear scan for multiple records
- **No indexing** - No secondary indexes for fast queries
- **Memory inefficient** - Must load entire index for pagination
- **No query optimization** - No query planning or optimization

#### Storage Overhead
- **Space inefficient** - Old versions never removed (unless compacted)
- **Index overhead** - Separate index files for each collection
- **Fragmentation** - Log files grow indefinitely
- **No compression** - No built-in data compression

#### Scalability Limitations
- **Single machine** - No distributed storage
- **Memory bound** - Index must fit in memory
- **File system limits** - Limited by filesystem capabilities
- **No sharding** - No horizontal scaling

#### Feature Limitations
- **No transactions** - No ACID guarantees across operations
- **No relationships** - No foreign keys or joins
- **No aggregation** - No built-in aggregation functions
- **No full-text search** - No text search capabilities

---

## Architecture Overview

### High-Level Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   HTTP Client   │    │   HTTP Client   │    │   HTTP Client   │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌─────────────▼─────────────┐
                    │     NestJS Application    │
                    │  ┌─────────────────────┐  │
                    │  │   App Controller    │  │
                    │  │   (REST Endpoints)  │  │
                    │  └──────────┬──────────┘  │
                    │             │             │
                    │  ┌──────────▼──────────┐  │
                    │  │  Database Service   │  │
                    │  │  (Business Logic)   │  │
                    │  └──────────┬──────────┘  │
                    │             │             │
                    │  ┌──────────▼──────────┐  │
                    │  │   Index Manager     │  │
                    │  │  (Index Operations) │  │
                    │  └──────────┬──────────┘  │
                    │             │             │
                    │  ┌──────────▼──────────┐  │
                    │  │  Storage Service    │  │
                    │  │ (Serialization)     │  │
                    │  └─────────────────────┘  │
                    └─────────────┬─────────────┘
                                  │
                    ┌─────────────▼─────────────┐
                    │      File System         │
                    │  ┌─────────────────────┐  │
                    │  │   Log Files         │  │
                    │  │ ({collection}.log)  │  │
                    │  └─────────────────────┘  │
                    │  ┌─────────────────────┐  │
                    │  │   Index Files       │  │
                    │  │ ({collection}.index │  │
                    │  │  .json)             │  │
                    │  └─────────────────────┘  │
                    └───────────────────────────┘
```

### Component Responsibilities

#### App Controller
- **HTTP endpoint handling**
- **Request validation**
- **Response formatting**
- **Error handling**

#### Database Service
- **Core database operations**
- **Collection management**
- **Record CRUD operations**
- **Pagination logic**

#### Index Manager
- **Index file operations**
- **Position tracking**
- **Version management**
- **Soft deletion handling**

#### Storage Service
- **Strategy selection**
- **Serialization management**
- **Format abstraction**

#### Storage Strategies
- **Data serialization**
- **Format-specific encoding**
- **Binary/text handling**

---

## Installation and Setup

### Prerequisites
- Node.js (version 18 or higher)
- npm or pnpm package manager
- TypeScript (included in dependencies)

### Installation Steps

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd simple-nosql-db
   ```

2. **Install dependencies**
   ```bash
   npm install
   # or
   pnpm install
   ```

3. **Build the application**
   ```bash
   npm run build
   ```

4. **Create environment file**
   Create a `.env` file in the project root with the following content:
   ```bash
   # Simple NoSQL Database Environment Configuration
   
   # Storage type for the database (json, yaml, binary)
   SDD_STORE_TYPE=json
   
   # Port for the application to run on
   PORT=3000
   ```

5. **Start the application**
   ```bash
   # Development mode
   npm run start:dev
   
   # Production mode
   npm run start:prod
   ```

### Environment Setup
- **Port**: Default 3000 (configurable via PORT environment variable)
- **Data Directory**: `./data` (configurable via SDD_DATA_PATH)
- **Storage Type**: JSON (configurable via SDD_STORE_TYPE)

---

## Configuration

### Environment Variables

| Variable | Description | Default | Options |
|----------|-------------|---------|---------|
| `PORT` | Server port | 3000 | Any valid port number |
| `SDD_STORE_TYPE` | Storage format | json | json, yaml, binary |
| `SDD_DATA_PATH` | Data directory | ./data | Any valid directory path |
| `NODE_ENV` | Environment mode | development | development, production, test |

### Storage Type Configuration

#### JSON Storage (Default)
- Human-readable format
- Easy debugging
- Good for development
- Larger file sizes

#### YAML Storage
- Human-readable format
- More compact than JSON
- Good for configuration data
- YAML parsing overhead

#### Binary Storage
- Compact format
- Fast serialization
- Good for production
- Not human-readable

---

## Testing

### Test Structure
- **Unit Tests**: Individual component testing
- **E2E Tests**: Full application testing
- **Test Data**: Isolated in `data_test` directory

### Running Tests

```bash
# Run all tests
npm test

# Run unit tests only
npm run test:unit

# Run E2E tests only
npm run test:e2e

# Run tests with coverage
npm run test:cov

# Run tests in watch mode
npm run test:watch
```

### Test Coverage
- **Database Service**: Core functionality testing
- **API Endpoints**: Complete CRUD operation testing
- **Error Handling**: Edge case and error scenario testing
- **Validation**: Input validation testing

### Test Data Management
- Tests use separate `data_test` directory
- Automatic cleanup after test completion
- Isolated test data per test case
- No interference with production data

---

## Additional Package Explanations

### class-validator

**Purpose**: Runtime validation of incoming data to ensure data integrity and security.

**Why we chose it**:

1. **Runtime Type Safety**: While TypeScript provides compile-time type checking, class-validator ensures that data coming from HTTP requests (which are always `any` type) matches our expected structure at runtime.

2. **Security**: Prevents malicious or malformed data from entering our database. Without validation, users could send unexpected data types, missing required fields, or oversized payloads that could crash the application.

3. **Data Integrity**: Ensures that collection names follow our naming conventions (alphanumeric with hyphens/underscores), pagination parameters are within valid ranges, and required fields are present.

4. **Clear Error Messages**: Provides detailed, user-friendly error messages when validation fails, making it easier for API consumers to understand what went wrong.

5. **NestJS Integration**: Seamlessly integrates with NestJS's validation pipe system, allowing automatic validation of all incoming requests without manual validation code.

6. **Decorator-based**: Uses decorators to define validation rules directly on DTO classes, keeping validation logic close to the data structure definition.

**Examples in our project**:
- Collection names must be 1-50 characters, start with a letter, and contain only alphanumeric characters, hyphens, and underscores
- Pagination limits must be between 1-1000
- Record IDs must be non-empty strings
- All required fields must be present and non-empty

### class-transformer

**Purpose**: Transform incoming data to the correct types and format before validation and processing.

**Why we chose it**:

1. **Type Conversion**: HTTP requests send all data as strings. class-transformer automatically converts query parameters (like `limit` and `skip`) from strings to numbers before validation.

2. **Data Sanitization**: Automatically trims whitespace from string inputs, preventing issues with accidental spaces in collection names or record IDs.

3. **Nested Object Transformation**: Handles complex nested object transformations, ensuring that the data structure matches our DTO expectations.

4. **Consistent Data Format**: Ensures that data is in the expected format before it reaches our business logic, preventing type-related errors.

5. **NestJS Integration**: Works seamlessly with NestJS's validation pipe, transforming data before validation occurs.

6. **Decorator-based**: Uses decorators like `@Transform()` and `@Type()` to define transformation rules declaratively.

**Examples in our project**:
- Query parameters `limit` and `skip` are automatically converted from strings to numbers
- Collection names and record IDs are automatically trimmed of whitespace
- Nested objects in request bodies are properly transformed to match DTO structure

### uuid Package

**Purpose**: Generate unique identifiers for database records.

**Why we chose it**:

1. **Uniqueness Guarantee**: UUIDs (Universally Unique Identifiers) provide a very high probability of uniqueness across different systems and time periods, eliminating ID conflicts.

2. **No Central Authority**: Unlike auto-incrementing IDs, UUIDs don't require a central authority to generate unique IDs, making them perfect for distributed systems.

3. **Collision Resistance**: The probability of generating duplicate UUIDs is astronomically low (1 in 2^122 for UUID4), making them practically collision-free.

4. **Standard Format**: UUIDs follow RFC 4122 standard, making them universally recognized and compatible across different systems.

5. **No Sequential Information**: UUIDs don't reveal information about creation order or system state, providing better security than sequential IDs.

6. **Database Agnostic**: UUIDs work with any database system and don't rely on database-specific auto-increment features.

**Usage in our project**:
- Every new record gets a unique UUID as its identifier
- UUIDs are used as keys in our index files
- UUIDs ensure no conflicts when records are created concurrently
- UUIDs make it safe to merge data from different database instances

---

## Conclusion

The Simple NoSQL Database is a well-architected, lightweight database solution optimized for write-heavy workloads. Its log-structured design provides excellent write performance and data durability, while its simple file-based storage makes it easy to deploy and maintain.

The system's O(n) read complexity and lack of advanced querying features make it suitable for specific use cases where write performance and simplicity are prioritized over complex querying capabilities. It's an excellent choice for logging systems, audit trails, event sourcing, and applications where data integrity and write throughput are more important than complex read operations.

The modular architecture with clear separation of concerns makes it easy to extend and maintain, while the comprehensive test suite ensures reliability and correctness of the implementation.
