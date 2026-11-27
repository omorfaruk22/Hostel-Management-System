import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { MongooseModule, InjectModel, InjectConnection, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Connection, HydratedDocument, Model, Types } from 'mongoose';
import { IsArray, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { baseSchemaOptions, moneyPath, toPaisa, fromPaisa } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';

/* ---------- Schemas ---------- */
export type SupplierDocument = HydratedDocument<Supplier>;
@Schema({ ...baseSchemaOptions, collection: 'suppliers' })
export class Supplier {
  @Prop({ type: Types.ObjectId, ref: 'Branch', index: true })
  branch?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ lowercase: true, trim: true })
  email?: string;

  @Prop({ default: '' })
  address: string;

  @Prop({ default: '' })
  notes: string;
}
export const SupplierSchema = SchemaFactory.createForClass(Supplier);

export type ProductDocument = HydratedDocument<Product>;
@Schema({ ...baseSchemaOptions, collection: 'inventory' })
export class Product {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true, index: true })
  category: string; // e.g. furniture, electrical, food, cleaning, stationery

  @Prop({ default: 'pcs' })
  unit: string;

  @Prop({ default: '' })
  sku: string;

  @Prop({ type: Number, default: 0, min: 0 })
  quantity: number;

  @Prop({ type: Number, default: 5, min: 0 })
  reorderLevel: number;

  @Prop(moneyPath({ default: 0 }))
  purchasePrice: number;

  @Prop({ default: 'active', enum: ['active', 'inactive'], index: true })
  status: string;

  @Prop({ default: '' })
  notes: string;
}
export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ branch: 1, name: 1 }, { unique: true });

export type StockMovementDocument = HydratedDocument<StockMovement>;
@Schema({ ...baseSchemaOptions, collection: 'stockMovements' })
export class StockMovement {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Product', required: true, index: true })
  product: Types.ObjectId;

  @Prop({ required: true, enum: ['purchase', 'issue', 'damaged', 'adjustment', 'return'], index: true })
  type: string;

  @Prop({ type: Number, required: true }) // signed: +in / -out
  quantity: number;

  @Prop(moneyPath({ default: 0 }))
  unitCost: number;

  @Prop({ default: '' })
  reference: string; // purchase challan / issue note / reason

  @Prop({ default: '' })
  note: string;

  @Prop({ default: () => new Date(), index: true })
  date: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}
export const StockMovementSchema = SchemaFactory.createForClass(StockMovement);
StockMovementSchema.index({ branch: 1, date: -1 });

/* ---------- DTOs ---------- */
class SupplierDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @MinLength(2) name: string;
  @IsString() phone: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() notes?: string;
}
class ProductDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @MinLength(1) name: string;
  @IsString() category: string;
  @IsOptional() @IsString() unit?: string;
  @IsOptional() @IsString() sku?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) quantity?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) reorderLevel?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) purchasePrice?: number;
  @IsOptional() @IsString() notes?: string;
}
class MovementDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() product: string;
  @IsEnum(['purchase', 'issue', 'damaged', 'adjustment', 'return']) type: string;
  @Type(() => Number) @IsNumber() quantity: number; // absolute value; sign derived from type
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) unitCost?: number;
  @IsOptional() @IsString() reference?: string;
  @IsOptional() @IsString() note?: string;
}

export class InventoryService {
  constructor(
    @InjectModel(Supplier.name) private readonly suppliers: Model<Supplier>,
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(StockMovement.name) private readonly movements: Model<StockMovement>,
    @InjectConnection() private readonly connection: Connection,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  /* Suppliers */
  listSuppliers(query: Record<string, unknown>, user: any) {
    const filter: Record<string, unknown> = { ...searchFilter(query.search as string, ['name', 'phone', 'email']) };
    if (query.branch) filter.branch = new Types.ObjectId(String(query.branch));
    if (!user?.isSuper && query.branch) this.scope.assert(user, String(query.branch));
    return this.suppliers.find(filter).sort({ name: 1 }).populate('branch', 'name code').lean();
  }
  async createSupplier(dto: SupplierDto, user: any) {
    const branch = dto.branch ? this.scope.resolveWriteBranch(user, dto.branch) : undefined;
    const doc = await this.suppliers.create({ ...dto, branch: branch ? new Types.ObjectId(branch) : undefined });
    return doc.toJSON();
  }
  async updateSupplier(id: string, dto: Partial<SupplierDto>, user: any) {
    const doc = await this.suppliers.findById(id);
    if (!doc) throw new NotFoundException('Supplier পাওয়া যায়নি');
    if (doc.branch) this.scope.assert(user, doc.branch);
    Object.assign(doc, dto);
    await doc.save();
    return doc.toJSON();
  }
  async removeSupplier(id: string, user: any) {
    const doc = await this.suppliers.findById(id);
    if (!doc) throw new NotFoundException('Supplier পাওয়া যায়নি');
    if (doc.branch) this.scope.assert(user, doc.branch);
    await doc.deleteOne();
    return { deleted: true };
  }

  /* Products */
  async listProducts(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name', 'category', 'sku']),
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.category) filter.category = query.category;
    if (query.status) filter.status = query.status;
    if (query.lowStock === 'true') filter.$expr = { $lte: ['$quantity', '$reorderLevel'] } as any;
    const sort = getSort(query as any, ['name', 'quantity', 'createdAt']);
    const [items, total] = await Promise.all([
      this.products.find(filter).sort(sort).skip(skip).limit(limit).populate('branch', 'name code').lean(),
      this.products.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async createProduct(dto: ProductDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    const doc = await this.products.create({
      ...dto,
      branch: new Types.ObjectId(branch),
      quantity: dto.quantity ?? 0,
      reorderLevel: dto.reorderLevel ?? 5,
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'PRODUCT_CREATED', module: 'inventory', targetId: String(doc._id), branch, after: { name: doc.name } });
    return doc.toJSON();
  }

  async updateProduct(id: string, dto: Partial<ProductDto>, user: any) {
    const doc = await this.products.findById(id);
    if (!doc) throw new NotFoundException('Product পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    const { branch, quantity, ...rest } = dto as any; // stock changes only via movements
    Object.assign(doc, rest);
    await doc.save();
    return doc.toJSON();
  }

  async removeProduct(id: string, user: any) {
    const doc = await this.products.findById(id);
    if (!doc) throw new NotFoundException('Product পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    const movements = await this.movements.countDocuments({ product: doc._id });
    if (movements > 0) {
      doc.status = 'inactive';
      await doc.save();
      return { deactivated: true, reason: 'স্টক মুভমেন্ট আছে, তাই inactive করা হয়েছে' };
    }
    await doc.deleteOne();
    return { deleted: true };
  }

  lowStock(user: any, branch?: string) {
    const filter: Record<string, unknown> = {
      status: 'active',
      ...this.scope.filter(user, branch),
    };
    return this.products.find(filter).lean().then((items) =>
      items.filter((p: any) => Number(p.quantity) <= Number(p.reorderLevel)),
    );
  }

  /* Stock movements — append-only; product quantity updated in the same transaction. */
  async recordMovement(dto: MovementDto, user: any) {
    const product = await this.products.findById(dto.product);
    if (!product) throw new NotFoundException('Product পাওয়া যায়নি');
    this.scope.assert(user, product.branch);
    const abs = Math.abs(Number(dto.quantity));
    if (!Number.isFinite(abs) || abs === 0) throw new BadRequestException('quantity শূন্য হতে পারে না');
    const signed = ['purchase', 'return', 'adjustment'].includes(dto.type)
      ? (dto.type === 'adjustment' ? Number(dto.quantity) : abs) // adjustment may be ±
      : -abs; // issue / damaged
    if (signed < 0 && product.quantity + signed < 0) {
      throw new BadRequestException(`পর্যাপ্ত স্টক নেই (বর্তমান: ${product.quantity} ${product.unit})`);
    }
    const session = await this.connection.startSession();
    let movementId = '';
    try {
      await session.withTransaction(async () => {
        const [movement] = await this.movements.create([{
          branch: product.branch,
          product: product._id,
          type: dto.type,
          quantity: signed,
          unitCost: dto.unitCost ?? 0,
          reference: dto.reference || '',
          note: dto.note || '',
          date: new Date(),
          createdBy: new Types.ObjectId(user.id),
        }], { session });
        movementId = String(movement._id);
        await this.products.updateOne({ _id: product._id }, { $inc: { quantity: signed } }).session(session);
      });
    } finally {
      await session.endSession();
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'STOCK_MOVEMENT', module: 'inventory', targetId: movementId, branch: String(product.branch), after: { type: dto.type, quantity: signed } });
    return { movementId, quantity: signed };
  }

  async listMovements(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.product) filter.product = new Types.ObjectId(String(query.product));
    if (query.type) filter.type = query.type;
    if (query.from || query.to) {
      filter.date = {} as Record<string, Date>;
      if (query.from) (filter.date as any).$gte = new Date(String(query.from));
      if (query.to) (filter.date as any).$lte = new Date(String(query.to) + 'T23:59:59.999Z');
    }
    const [items, total] = await Promise.all([
      this.movements.find(filter).sort({ date: -1 }).skip(skip).limit(limit).populate('product', 'name category unit').lean(),
      this.movements.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }
}

@Controller('inventory')
export class InventoryController {
  constructor(private readonly service: InventoryService) {}

  @Get('suppliers') @Permissions('inventory.read')
  suppliers(@Query() query: Record<string, unknown>, @CurrentUser() user: any) { return this.service.listSuppliers(query, user); }

  @Post('suppliers') @Permissions('inventory.manage')
  createSupplier(@Body() dto: SupplierDto, @CurrentUser() user: any) { return this.service.createSupplier(dto, user); }

  @Patch('suppliers/:id') @Permissions('inventory.manage')
  updateSupplier(@Param('id') id: string, @Body() dto: Partial<SupplierDto>, @CurrentUser() user: any) { return this.service.updateSupplier(id, dto, user); }

  @Delete('suppliers/:id') @Permissions('inventory.manage')
  removeSupplier(@Param('id') id: string, @CurrentUser() user: any) { return this.service.removeSupplier(id, user); }

  @Get('products') @Permissions('inventory.read')
  products(@Query() query: Record<string, unknown>, @CurrentUser() user: any) { return this.service.listProducts(query, user); }

  @Post('products') @Permissions('inventory.manage')
  createProduct(@Body() dto: ProductDto, @CurrentUser() user: any) { return this.service.createProduct(dto, user); }

  @Patch('products/:id') @Permissions('inventory.manage')
  updateProduct(@Param('id') id: string, @Body() dto: Partial<ProductDto>, @CurrentUser() user: any) { return this.service.updateProduct(id, dto, user); }

  @Delete('products/:id') @Permissions('inventory.manage')
  removeProduct(@Param('id') id: string, @CurrentUser() user: any) { return this.service.removeProduct(id, user); }

  @Get('low-stock') @Permissions('inventory.read')
  lowStock(@Query('branch') branch: string | undefined, @CurrentUser() user: any) { return this.service.lowStock(user, branch); }

  @Get('movements') @Permissions('inventory.read')
  movements(@Query() query: Record<string, unknown>, @CurrentUser() user: any) { return this.service.listMovements(query, user); }

  @Post('movements') @Permissions('inventory.manage')
  recordMovement(@Body() dto: MovementDto, @CurrentUser() user: any) { return this.service.recordMovement(dto, user); }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Supplier.name, schema: SupplierSchema },
    { name: Product.name, schema: ProductSchema },
    { name: StockMovement.name, schema: StockMovementSchema },
  ])],
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService, MongooseModule],
})
export class InventoryModule {}
