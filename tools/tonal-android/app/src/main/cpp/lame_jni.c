/* JNI most između Kotlina i LAME MP3 enkodera. Svaka konverzija ima svoj handle. */
#include <jni.h>
#include <stdint.h>
#include <stdlib.h>
#include "lame.h"

JNIEXPORT jlong JNICALL
Java_com_basa_bashtonal_dl_Lame_init(JNIEnv *env, jclass cls, jint sampleRate, jint channels, jint kbps, jint quality) {
    lame_global_flags *gf = lame_init();
    if (!gf) return 0;
    lame_set_in_samplerate(gf, sampleRate);
    lame_set_num_channels(gf, channels);
    lame_set_out_samplerate(gf, sampleRate == 48000 || sampleRate == 44100 || sampleRate == 32000 ? sampleRate : 44100);
    lame_set_VBR(gf, vbr_off);
    lame_set_brate(gf, kbps);
    lame_set_quality(gf, quality);
    lame_set_mode(gf, channels == 1 ? MONO : JOINT_STEREO);
    lame_set_bWriteVbrTag(gf, 1);
    if (lame_init_params(gf) < 0) {
        lame_close(gf);
        return 0;
    }
    return (jlong) (intptr_t) gf;
}

JNIEXPORT jint JNICALL
Java_com_basa_bashtonal_dl_Lame_encode(JNIEnv *env, jclass cls, jlong handle, jshortArray pcm, jint samplesPerChannel, jint channels, jbyteArray out) {
    lame_global_flags *gf = (lame_global_flags *) (intptr_t) handle;
    jshort *in = (*env)->GetShortArrayElements(env, pcm, NULL);
    jbyte *o = (*env)->GetByteArrayElements(env, out, NULL);
    jsize outLen = (*env)->GetArrayLength(env, out);
    int n;
    if (channels == 2) {
        n = lame_encode_buffer_interleaved(gf, in, samplesPerChannel, (unsigned char *) o, outLen);
    } else {
        n = lame_encode_buffer(gf, in, in, samplesPerChannel, (unsigned char *) o, outLen);
    }
    (*env)->ReleaseShortArrayElements(env, pcm, in, JNI_ABORT);
    (*env)->ReleaseByteArrayElements(env, out, o, 0);
    return n;
}

JNIEXPORT jint JNICALL
Java_com_basa_bashtonal_dl_Lame_flush(JNIEnv *env, jclass cls, jlong handle, jbyteArray out) {
    lame_global_flags *gf = (lame_global_flags *) (intptr_t) handle;
    jbyte *o = (*env)->GetByteArrayElements(env, out, NULL);
    jsize outLen = (*env)->GetArrayLength(env, out);
    int n = lame_encode_flush(gf, (unsigned char *) o, outLen);
    (*env)->ReleaseByteArrayElements(env, out, o, 0);
    return n;
}

JNIEXPORT jint JNICALL
Java_com_basa_bashtonal_dl_Lame_lametag(JNIEnv *env, jclass cls, jlong handle, jbyteArray out) {
    lame_global_flags *gf = (lame_global_flags *) (intptr_t) handle;
    jbyte *o = (*env)->GetByteArrayElements(env, out, NULL);
    jsize outLen = (*env)->GetArrayLength(env, out);
    size_t n = lame_get_lametag_frame(gf, (unsigned char *) o, (size_t) outLen);
    (*env)->ReleaseByteArrayElements(env, out, o, 0);
    return (jint) n;
}

JNIEXPORT void JNICALL
Java_com_basa_bashtonal_dl_Lame_close(JNIEnv *env, jclass cls, jlong handle) {
    lame_global_flags *gf = (lame_global_flags *) (intptr_t) handle;
    if (gf) lame_close(gf);
}
