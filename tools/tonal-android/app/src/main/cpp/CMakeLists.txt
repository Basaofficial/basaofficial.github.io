cmake_minimum_required(VERSION 3.22.1)
project(tonallame C)

file(GLOB LAME_SRC ${CMAKE_CURRENT_SOURCE_DIR}/lame/libmp3lame/*.c)

add_library(tonallame SHARED lame_jni.c ${LAME_SRC})

target_include_directories(tonallame PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}/config
    ${CMAKE_CURRENT_SOURCE_DIR}/lame/include
    ${CMAKE_CURRENT_SOURCE_DIR}/lame/libmp3lame)

target_compile_definitions(tonallame PRIVATE HAVE_CONFIG_H)
target_compile_options(tonallame PRIVATE -O3 -w -fno-strict-aliasing)
target_link_libraries(tonallame m log)
target_link_options(tonallame PRIVATE "-Wl,-z,max-page-size=16384")
