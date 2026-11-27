import { Module, Controller, Post, Get, Param, UploadedFile, UseInterceptors, BadRequestException, NotFoundException, Res } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'fs';
import { extname, join, normalize } from 'path';
import { randomUUID } from 'crypto';
import { Public, CurrentUser } from '../../common/decorators';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
const UPLOAD_ROOT = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
const SAFE_PART = /^[A-Za-z0-9._-]+$/;

@Controller('uploads')
export class UploadsController {
  /**
   * Authenticated file upload. Stores under UPLOAD_DIR/<yyyy>/<mm>/<uuid>.<ext>.
   * In production, point STORAGE_MODE=cloudinary and keep metadata URLs instead —
   * see docs/DEPLOYMENT.md. Card details / secrets must never be uploaded.
   */
  @Post()
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (!ALLOWED_MIME.has(file.mimetype)) return cb(new BadRequestException('শুধু JPG, PNG, WEBP অথবা PDF আপলোড করা যাবে') as any, false);
      cb(null, true);
    },
  }))
  upload(@UploadedFile() file: any, @CurrentUser() user: any) {
    if (!file) throw new BadRequestException('file প্রয়োজন');
    const now = new Date();
    const y = String(now.getFullYear());
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const dir = join(UPLOAD_ROOT, y, m);
    mkdirSync(dir, { recursive: true });
    const ext = extname(file.originalname || '').toLowerCase() || (file.mimetype === 'application/pdf' ? '.pdf' : '.bin');
    const name = `${randomUUID()}${ext}`;
    writeFileSync(join(dir, name), file.buffer);
    const path = `${y}/${m}/${name}`;
    return { path, url: `/api/v1/uploads/files/${path}`, mime: file.mimetype, size: file.size, uploadedBy: user?.id };
  }

  @Public()
  @Get('files/:y/:m/:name')
  serve(@Param('y') y: string, @Param('m') m: string, @Param('name') name: string, @Res() res: Response) {
    if (!SAFE_PART.test(y) || !SAFE_PART.test(m) || !SAFE_PART.test(name)) throw new BadRequestException('Invalid path');
    const filePath = normalize(join(UPLOAD_ROOT, y, m, name));
    if (!filePath.startsWith(normalize(UPLOAD_ROOT))) throw new BadRequestException('Invalid path');
    if (!existsSync(filePath)) throw new NotFoundException('File পাওয়া যায়নি');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    createReadStream(filePath).pipe(res);
  }
}

@Module({
  controllers: [UploadsController],
})
export class UploadsModule {}
