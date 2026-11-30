import { v2 as cloudinary } from 'cloudinary';
import { StorageService } from './storage.service';

describe('StorageService (videos)', () => {
    const service = new StorageService(cloudinary);

    beforeAll(() => {
        cloudinary.config({ cloud_name: 'student-hub-test', api_key: 'key', api_secret: 'secret' });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe('uploadVideo', () => {
        it('uploads the file as a private video in the reels folder', async () => {
            const response = { public_id: 'reel-123', resource_type: 'video' };
            const upload = jest.spyOn(cloudinary.uploader, 'upload').mockResolvedValue(response as never);

            await expect(service.uploadVideo('/tmp/compressed.mp4', 'reel.mp4')).resolves.toBe(response);
            expect(upload).toHaveBeenCalledWith('/tmp/compressed.mp4', {
                resource_type: 'video',
                type: 'authenticated',
                asset_folder: 'student-hub/reels',
                display_name: 'reel.mp4',
            });
        });
    });

    describe('signed URLs', () => {
        it('signs the MP4 delivery URL of an authenticated video', () => {
            const url = service.generateVideoUrl('reel-123');

            expect(url).toMatch(/^https:\/\/res\.cloudinary\.com\/student-hub-test\/video\/authenticated\/s--[\w-]{8}--\/.*reel-123\.mp4(\?.*)?$/);
        });

        it('signs a JPG poster URL taken from the first frame', () => {
            const url = service.generateVideoThumbnailUrl('reel-123');

            expect(url).toMatch(/^https:\/\/res\.cloudinary\.com\/student-hub-test\/video\/authenticated\/s--[\w-]{8}--\/so_0\/.*reel-123\.jpg(\?.*)?$/);
        });
    });

    describe('deleteVideo', () => {
        it('deletes the video and invalidates the CDN cache', async () => {
            const destroy = jest.spyOn(cloudinary.uploader, 'destroy').mockResolvedValue({ result: 'ok' });

            await expect(service.deleteVideo('reel-123')).resolves.toBeUndefined();
            expect(destroy).toHaveBeenCalledWith('reel-123', {
                resource_type: 'video',
                type: 'authenticated',
                invalidate: true,
            });
        });
    });
});
