using GitInsight.Domain.Interfaces;
using System.Security.Cryptography;
using System.Text;

namespace GitInsight.Infrastructure.Security;

public sealed class AesEncryptionService(string masterKey) : IEncryptionService
{
    public string Encrypt(string plaintext)
    {
        var key = Convert.FromBase64String(masterKey);
        var nonce = RandomNumberGenerator.GetBytes(12);
        var plaintextBytes = Encoding.UTF8.GetBytes(plaintext);
        var cipher = new byte[plaintextBytes.Length];
        var tag = new byte[16];

        using var aes = new AesGcm(key, tag.Length);
        aes.Encrypt(nonce, plaintextBytes, cipher, tag);

        return $"v1:{Convert.ToBase64String(nonce)}:{Convert.ToBase64String(tag)}:{Convert.ToBase64String(cipher)}";
    }

    public string Decrypt(string cipherText)
    {
        var parts = cipherText.Split(':');
        if (parts.Length != 4)
        {
            throw new InvalidOperationException("Invalid cipher payload format.");
        }

        var key = Convert.FromBase64String(masterKey);
        var nonce = Convert.FromBase64String(parts[1]);
        var tag = Convert.FromBase64String(parts[2]);
        var cipher = Convert.FromBase64String(parts[3]);
        var plaintext = new byte[cipher.Length];

        using var aes = new AesGcm(key, tag.Length);
        aes.Decrypt(nonce, cipher, tag, plaintext);

        return Encoding.UTF8.GetString(plaintext);
    }
}
